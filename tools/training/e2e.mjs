// 教官の訓練を実際の操作（キー・マウス）で最初から最後まで通す。視点だけは値を入れる（画面のない環境はマウスを固定できない）。
//   node tools/training/e2e.mjs URL OUT [WxH|phone]
import { chromium } from 'playwright';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { takeSlot } from '../slot.mjs';
const [url, out, size = '1280x720'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await takeSlot();
const browser = await chromium.launch({ args: ['--use-angle=metal', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] });
const phone = size === 'phone', [w, h] = phone ? [844, 390] : size.split('x').map(Number);
const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...(phone ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
const page = await ctx.newPage(), errors = [];
page.on('pageerror', (e) => { if (!/pointer ?lock/i.test(e.message)) errors.push(e.stack || e.message); });
page.on('console', (m) => { if (m.type() === 'error' && !/pointer ?lock/i.test(m.text())) errors.push(m.text()); });
const ev = (f, a) => page.evaluate(f, a), shot = (n) => page.screenshot({ path: `${out}/${size}_${n}.jpg`, quality: 80 });
const step = () => ev(() => { const t = window.game.tutorial.training; return t?.s ? t.current()?.id : null; });
const until = async (id, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await step() !== id) return; await wait(150); } throw new Error(`手順 ${id} が終わらない`); };
const press = async (k, ms = 80) => { await page.keyboard.down(k); await wait(ms); await page.keyboard.up(k); };
/** 標的の点へ向く */
const aim = (x, y, z) => ev(([x, y, z]) => { const P = window.game.player, e = P.eye, dx = x - e.x, dy = y - e.y, dz = z - e.z; P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(dy, Math.hypot(dx, dz)); }, [x, y, z]);
const walk = async (x, z, near) => { for (let i = 0; i < 80; i++) { const d = await ev(([x, z]) => { const P = window.game.player, dx = x - P.pos.x, dz = z - P.pos.z; P.yaw = Math.atan2(-dx, -dz); P.pitch = 0; return Math.hypot(dx, dz); }, [x, z]); if (d < near) return; await press('KeyW', 200); } throw new Error('歩いて着けない ' + x + ',' + z); };
const save = () => ev(() => { const p = window.game.profile.toJSON(); return JSON.stringify([p.money, p.stash, p.equip, p.pockets, p.secure, p.keys, p.stats, p.econ, p.progress, p.coll], (k, v) => (k === 'uid' ? undefined : v)); });   // uid は読み直すたびに振り直される
const center = async (sel) => { const b = await page.locator(sel).first().boundingBox(); assert.ok(b, sel); return [b.x + b.width / 2, b.y + b.height / 2]; };
const drag = async (uid, gridSel, fx = 0.5, fy = 0.5) => { const [x, y] = await center(`#inv-root [data-uid="${uid}"]`); const b = await page.locator(gridSel).first().boundingBox(); assert.ok(b, gridSel); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 12, y + 12, { steps: 3 }); await page.mouse.move(b.x + b.width * fx, b.y + b.height * fy, { steps: 8 }); await page.mouse.up(); await wait(300); };
const uidOf = (pred) => ev((src) => { const g = window.game, f = new Function('it', 'g', `return (${src})(it, g)`); const grids = [...g.profile.carryGrids(), ...(g.inv.loot?.grid ? [g.inv.loot.grid] : [])]; for (const gr of grids) for (const it of gr.items) if (f(it, g)) return it.uid; return null; }, pred);

try {
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'tut', { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.game?.state === 'menu', null, { timeout: 60000 }); await wait(5000);
  await ev(() => { localStorage.removeItem('greyzone_tut_lobby'); localStorage.removeItem('greyzone_test_training_v1'); });
  await page.click('#start-btn'); await wait(800); await ev(() => document.querySelector('.gz-tm-item[data-id="raid"]')?.click()); await wait(3000);
  await page.waitForSelector('.tut-card', { timeout: 15000 }); await shot('00_lobby_guide');
  for (let i = 0; i < 8 && !(await page.$('[data-tut=train]')); i++) { await page.click('[data-tut=next]'); await wait(400); }
  await shot('01_lobby_last');
  const before = await save();
  await page.click('[data-tut=train]'); await page.waitForSelector('.npc-dlg', { timeout: 15000 }); await wait(300); await shot('02_menu');
  await page.click('.npc-dlg [data-a=go]'); await wait(2500);
  assert.equal(await step(), 'move'); await shot('03_move');
  if (phone) {   // タッチ: 字幕のボタンで飛ばす・やめる（品の移動は実機で未確認）
    assert.ok(await page.locator('.npc-radio [data-npc=skip]').isVisible());
    await page.tap('.npc-radio [data-npc=skip]'); await wait(500); assert.equal(await step(), 'look'); await shot('04_look');
    await page.tap('.npc-radio [data-npc=quit]'); await wait(1500); assert.equal(await step(), null); assert.equal(await save(), before); console.log('OK タッチで飛ばす・やめる');
    throw null;
  }
  await walk(6.2, 3.2, 1.2); await until('move');
  assert.equal(await step(), 'look');
  for (let i = 0; i < 10 && await step() === 'look'; i++) { await ev(() => { window.game.player.yaw += 0.5; }); await wait(120); }
  await until('look'); assert.equal(await step(), 'shoot'); await shot('04_shoot');
  await walk(2.9, 1.2, 0.5); await aim(-6, 1.35, -10); await wait(200);
  for (let i = 0; i < 40 && await step() === 'shoot'; i++) { await aim(-6, 1.35, -10); await page.mouse.down({ button: 'right' }); await wait(500); await aim(-6, 1.35, -10); await page.mouse.down(); await wait(40); await page.mouse.up(); await wait(350); await page.mouse.up({ button: 'right' }); await wait(100); }
  await until('shoot', 3000); assert.equal(await step(), 'reload'); await shot('05_reload');
  await press('KeyR'); await until('reload'); assert.equal(await step(), 'loot');
  await walk(6.4, 3.2, 0.5); await aim(7.6, 0.5, 3.2); await wait(300); await shot('06_box');
  await press('KeyF'); await until('loot'); await wait(3500); await shot('07_box_open');
  assert.equal(await step(), 'take');
  const loot = await uidOf('(it) => it.id === "l_wire"');
  { const [x, y] = await center(`#inv-root [data-uid="${loot}"]`); await page.mouse.move(x - 40, y + 60); await page.mouse.move(x, y, { steps: 6 }); await wait(600); await press('KeyF'); }
  await until('take'); assert.equal(await step(), 'rig'); await shot('08_rig');
  const kit = await uidOf('(it) => it.id === "m_kit"');
  await drag(kit, '#inv-root [data-grid="pockets"]', 0.2, 0.5);
  await until('rig'); assert.equal(await step(), 'secure'); await shot('09_secure');
  await drag(loot, '#inv-root [data-grid="secure"]', 0.25, 0.25);
  await until('secure'); assert.equal(await step(), 'heal');
  await press('Tab'); await wait(600); await press('Tab'); await wait(700); await shot('10a_inventory_only');
  await press('Tab'); await wait(600); await shot('10_heal');
  await press('Digit5'); await until('heal', 30000); assert.equal(await step(), 'map'); await shot('11_map');
  await press('KeyM'); await until('map'); await wait(500); await press('KeyM'); await wait(500);
  assert.equal(await step(), 'exfil'); await shot('12_exfil');
  await walk(-6, 3.5, 1); await walk(-9.5, 10, 1.2); await wait(1500); await aim(-9.5, 1.2, 7); await shot('13_extracting');
  await page.waitForSelector('.npc-dlg [data-a=sell]', { timeout: 30000 }); await wait(500); await shot('14_result');
  await page.click('.npc-dlg [data-a=sell]'); await wait(400); await shot('15_balance');
  await page.click('.npc-dlg [data-a=close]'); await wait(800);
  assert.equal(await save(), before, '訓練の前後でセーブが違う'); console.log('OK 訓練の前後でセーブは同じ');
  const rec = await ev(() => JSON.parse(localStorage.getItem('greyzone_test_training_v1')));
  assert.equal(rec.clears, 1); assert.equal(Object.keys(rec.steps).length, 12); console.log('OK 修了と12手順の達成を記録', JSON.stringify({ runs: rec.runs, clears: rec.clears, sec: rec.bestSec }));
  assert.equal(await ev(() => localStorage.getItem('greyzone_range_snapshot') || localStorage.getItem('greyzone_test_range_snapshot')), null);
  assert.deepEqual(await ev(() => [window.game.state, !!window.game.rangeMode, document.body.classList.contains('gz-training'), window.game.containers.list.filter((c) => c.training).length]), ['menu', false, false, 0]);

  // 再受講: 左の一覧から開く → 飛ばす → 教官を非表示 → 中断
  await page.click('.u-nav [data-act=training]'); await wait(500); await shot('16_menu_again');
  await page.click('.npc-dlg [data-a=npc]'); await page.click('.npc-dlg [data-a=go]'); await wait(2000); await shot('17_hidden_npc');
  assert.equal(await page.$('.npc-radio .npc-face'), null);
  await press('Enter'); await wait(300); assert.equal(await step(), 'look');
  await press('Backspace'); await wait(200); await press('Backspace'); await wait(1500);
  assert.equal(await step(), null); assert.equal(await save(), before); console.log('OK 飛ばす・非表示・中断');
  await page.click('.u-nav [data-act=training]'); await wait(400); await page.click('.npc-dlg [data-a=npc]'); await page.click('.npc-dlg [data-a=go]'); await wait(1500);
  for (let i = 0; i < 11; i++) { await press('Enter'); await wait(250); }
  assert.equal(await step(), null); assert.equal(await save(), before); console.log('OK 全部飛ばしても拠点へ戻る');
  // 設定の行と、初出撃の目標1件
  await page.click('.u-top [data-tab=settings]'); await wait(1000); await page.locator('[data-tut-restart]').scrollIntoViewIfNeeded(); await shot('18_settings');
  // 途中で閉じても次の起動でセーブが戻る
  await page.click('.u-nav [data-act=training]'); await wait(400); await page.click('.npc-dlg [data-a=go]'); await wait(1500);
  await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.game?.state === 'menu', null, { timeout: 60000 }); await wait(2000);
  assert.equal(await save(), before); console.log('OK 途中で再読み込みしてもセーブは同じ');
  await ev(() => { localStorage.removeItem('greyzone_tut_raid'); }); await page.click('#start-btn'); await wait(500);
  await ev(() => document.querySelector('.gz-tm-item[data-id="raid"]')?.click()); await wait(2500);
  await ev(async () => { const g = window.game; g.tutorial.lobby.finish?.(); await g.prepareRaid('outskirts'); g.startRaid('outskirts'); await g.uncover(); }); await wait(2500); await shot('19_raid_goal');
  assert.equal(await ev(() => document.querySelectorAll('.npc-radio.raid .npc-goal').length), 1); console.log('OK 実戦は目標1件');
} catch (e) { if (e) errors.push(e.stack || e.message); if (e) { await shot('zz_fail').catch(() => {}); console.log('step', await step().catch(() => '?')); } }
await browser.close();
console.log(errors.length ? 'NG\n' + errors.join('\n').slice(0, 3000) : 'OK ページの例外なし');
process.exit(errors.length ? 1 : 0);
