// 2つのタブ: 後から進んだ方のセーブを、古い方のタブが上書きしないこと。使い方: node tools/economy/tabs.mjs URL
import { chromium } from 'playwright';
import { takeSlot } from '../slot.mjs';
await takeSlot();
const browser = await chromium.launch({ args: ['--use-angle=metal', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-webgl'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const errors = [];
const open = async () => { const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message)); await p.goto(process.argv[2]); await p.waitForFunction(() => window.game?.profile, null, { timeout: 60000 }); await p.waitForTimeout(3000); return p; };
const a = await open(), b = await open();
const save = (p, money) => p.evaluate((m) => { window.game.profile.money = m; return window.game.profile.save(); }, money);
const stored = (p) => p.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /^greyzone_profile/.test(k) && !/rev/.test(k)))).money);
const r = { bSaves: await save(b, 777000), aSavesStale: await save(a, 111), stored: await stored(a) };
r.tickets = await Promise.all([a, b].map((p) => p.evaluate(() => window.game.profile.econ.ticket.low)));
console.log(JSON.stringify(r), 'pageerrors', errors.length, errors.slice(0, 3).join(' / '));
await browser.close();
