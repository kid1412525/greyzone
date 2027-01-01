// 設定画面の感度・射撃の見た目・初期化を実際に操作して確かめる。node tools/recoil/settings-probe.mjs <出力先>
import { chromium } from 'playwright';
import fs from 'node:fs';

const out = process.argv[2] || '.', url = (process.env.GZ_URL || 'http://localhost:5391/') + '?test&testsave';
fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ args: ['--use-angle=metal', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = [];
page.on('pageerror', (e) => { if (!/pointer ?lock/i.test(e.message)) errors.push(e.message); });
await page.goto(url);
await page.waitForFunction(() => window.game?.state, null, { timeout: 90000 });
await sleep(2500);
for (const sel of ['#start-btn', '.gz-tm-item[data-id="raid"]']) { const b = await page.$(sel); if (b) { await b.click({ timeout: 5000 }).catch(() => {}); await sleep(800); } }
const r = await page.evaluate(async () => {
  const g = window.game, { mountSettingsUI } = await import('/src/ui/settings-ui.js'), { prefs, lookMul } = await import('/src/settings.js');
  const box = document.createElement('div'); box.style.cssText = 'color:#e8e6df;position:fixed;inset:0;z-index:99999;overflow:auto;background:#101213;padding:20px'; box.innerHTML = '<div class="gz-settings"></div>'; document.body.appendChild(box);
  mountSettingsUI(box, g, () => {});
  const set = (k, v) => { const e = box.querySelector(`[data-pref="${k}"]`); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); };
  const def = { ...lookMul(1, 4, true), shake: prefs.fxShake };
  set('hipSens', 0.5); set('adsSens', 0.8); set('zoomSens4', 0.5); set('fireSens', 0.6); set('sensY', 0.7); set('fxShake', 1); set('fxKick', 0.3);
  box.querySelector('[data-shotfx-val="lite"]').click();
  const changed = { hip: lookMul(0), ads4: lookMul(1, 4), fire: lookMul(1, 4, true), shake: prefs.fxShake, shot: prefs.fxShot };
  document.querySelector('[data-pref="fxShake"]').scrollIntoView({ block: 'center' });
  window.__box = box;
  return { def, changed };
});
await page.screenshot({ path: `${out}/after-settings-visual.png` });
await page.evaluate(() => window.__box.querySelector('[data-look-reset]').scrollIntoView({ block: 'start' }));
await page.screenshot({ path: `${out}/after-settings-sens.png` });
r.reset = await page.evaluate(async () => {
  window.__box.querySelector('[data-look-reset]').click();
  const { prefs, lookMul } = await import('/src/settings.js');
  return { mul: lookMul(1, 4, true), shake: prefs.fxShake, shot: prefs.fxShot, slider: window.__box.querySelector('[data-pref="fxShake"]').value, out: window.__box.querySelector('[data-pref-out="hipSens"]').textContent };
});
console.log(JSON.stringify(r)); console.log('errors', errors.slice(0, 5));
await browser.close();
