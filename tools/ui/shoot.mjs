// UI の撮影と検査。node tools/ui/shoot.mjs --url URL --out DIR --sizes 1280x720,1920x1080,phone,phonev --only home,hud  [--ui new|old]
// 専用の新しいブラウザ領域（空のセーブ）に tools/ui/fixture.js の持ち物を入れて撮る。普段のセーブには触らない。
import { chromium } from 'playwright';
import fs from 'node:fs';
import { takeSlot } from '../slot.mjs';
import { SCREENS } from './screens.mjs';
const A = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ')]; }));
const sizes = (A.sizes || '1280x720').split(','), only = A.only ? A.only.split(',') : null, out = A.out; fs.mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await takeSlot();
const browser = await chromium.launch({ args: ['--use-angle=metal', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
let errors = 0;
for (const sz of sizes) {
  const phone = sz.startsWith('phone'), [w, h] = phone ? (sz === 'phonev' ? [390, 844] : [844, 390]) : sz.split('x').map(Number);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? 2 : 1, ...(phone ? { isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' } : {}) });
  const page = await ctx.newPage(), log = (t) => { errors++; console.log(`!! [${sz}] ${t}`.slice(0, 500)); };
  page.on('pageerror', (e) => { if (!/pointer ?lock/i.test(e.message)) log('pageerror ' + (e.stack || e.message)); }); page.on('console', (m) => { if (m.type() === 'error' && !/pointer ?lock/i.test(m.text())) log('console ' + m.text()); });
  if (A.prefs) await page.addInitScript((p) => { const k = 'greyzone_settings_v1'; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) || '{}'), ...JSON.parse(p) })); }, A.prefs);
  await page.goto(A.url, { waitUntil: 'load', timeout: 60000 }); await page.waitForFunction(() => window.game?.state === 'menu', null, { timeout: 60000 }); await wait(5000);
  const ev = (f, a) => page.evaluate(f, a), shot = async (n) => { await page.screenshot({ path: `${out}/${sz}_${n}.png` }); };
  const T = { out, page, ev, wait, sz, phone, w, h, shot, log, audit: async (n, sel, over) => { const r = await ev(async ([s, o]) => (await import('/tools/ui/fixture.js')).audit(s, o), [sel, over]); console.log(`[${sz}] ${n}: ${r.length ? r.length + '件\n   ' + r.join('\n   ') : '問題なし'}`); } };
  await shot('00_title'); await page.evaluate(() => document.querySelector('#start-btn')?.click()); await wait(700); await shot('01_mainmenu');
  console.log(`[${sz}] seed`, JSON.stringify(await ev(async () => (await import('/tools/ui/fixture.js')).seed())));
  await ev(() => { document.querySelector('.gz-tm-item[data-id="raid"]')?.click(); }); await wait(2500); await ev(() => window.game.tutorial?.endLobby?.()); await ev(() => window.game.hideout.show()); await wait(2500);
  for (const s of SCREENS) { if (only ? !only.includes(s.id) : s.extra) continue; try { await s.run(T); } catch (e) { log(`${s.id}: ${e.message}`); } }
  await ctx.close();
}
await browser.close(); console.log(`撮影終わり エラー${errors}`); process.exit(0);
