// 射撃場で実際に撃って、照準と弾の向きの差・銃の傾き・単発の戻り時間を測る。画像と動画も残す。
// node tools/recoil/view-probe.mjs <ラベル> <出力先>   （GZ_URL で開発サーバーを指定。既定 http://localhost:5391/）
import { chromium } from 'playwright';
import fs from 'node:fs';

const [label = 'after', out = '.'] = process.argv.slice(2), url = (process.env.GZ_URL || 'http://localhost:5391/') + '?test&testsave';
fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ args: ['--use-angle=metal', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: out, size: { width: 1280, height: 720 } } });
const page = await context.newPage(), errors = [];
page.on('pageerror', (e) => { if (!/pointer ?lock/i.test(e.message)) errors.push(e.message); });
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(url);
await page.waitForFunction(() => window.game?.state, null, { timeout: 90000 });
await sleep(2500);
for (const sel of ['#start-btn', '.gz-tm-item[data-id="raid"]']) { const b = await page.$(sel); if (b) { await b.click({ timeout: 5000 }).catch(() => {}); await sleep(800); } }
await page.evaluate(async () => { const m = await import('/src/ui/range-ui.js'); if (!m.enterRange(window.game, { quiet: true })) throw new Error('range ' + window.game.state); });
await sleep(6000);

const GUNS = [['w_fal', {}], ['w_br762', {}], ['w_kr556', { sight: 'md_reddot' }], ['w_mk20', {}]];
const result = {};
for (const [id, mods] of GUNS) {
  await page.evaluate(async ([id, mods]) => {
    const g = window.game, { ITEMS } = await import('/src/items.js'), P = g.player;
    const ammo = Object.keys(ITEMS).find((k) => ITEMS[k].type === 'ammo' && ITEMS[k].caliber === ITEMS[id].caliber);
    g.profile.equip.primary = { id, uid: 900000 + id.length, count: 1, loaded: 500, ammoType: ammo, mods: Object.fromEntries(Object.entries(mods).filter(([, v]) => ITEMS[v]).map(([k, v]) => [k, { id: v, uid: 1, count: 1 }])), mode: 'auto' };
    P.slot = 'primary'; P.equipCurrent(); P.pitch = 0;
  }, [id, mods]);
  await sleep(1500);
  const rec = () => page.evaluate(() => {
    const g = window.game, P = g.player; window.__rec = [];
    const f = () => {
      if (!window.__rec) return;
      const c = g.camera.getWorldDirection(g.camera.position.clone()), a = P.forward, h = g.vm.holder;
      window.__rec.push({ t: performance.now(), cam: Math.acos(Math.min(1, c.dot(a))), cp: Math.asin(c.y) - Math.asin(a.y), rx: h.rotation.x, ry: h.rotation.y, z: h.position.z, pitch: P.pitch, ads: P.adsK });
      requestAnimationFrame(f);
    };
    f();
  });
  const take = () => page.evaluate(() => { const r = window.__rec; window.__rec = null; return r; });
  const row = {};
  for (const ads of [true, false]) {
    if (ads) await page.mouse.down({ button: 'right' });
    await sleep(900);
    await rec(); await sleep(250); await page.mouse.down();
    await sleep(400); await page.screenshot({ path: `${out}/${label}-${id}-${ads ? 'ads' : 'hip'}.png` });
    await sleep(400); await page.mouse.up(); await sleep(900);
    const r = await take(), rest = r[0];
    const max = (f) => Math.max(...r.map(f)) * 1000;
    row[ads ? 'ads' : 'hip'] = { camMrad: +max((s) => s.cam).toFixed(1), boreMrad: +max((s) => Math.hypot(s.rx - rest.rx, s.ry - rest.ry)).toFixed(1), backMm: +max((s) => s.z - rest.z).toFixed(1), climbDeg: +((Math.max(...r.map((s) => s.pitch)) - rest.pitch) * 180 / Math.PI).toFixed(2), adsK: +rest.ads.toFixed(2) };
    if (ads) await page.mouse.up({ button: 'right' });
    await page.evaluate(() => { window.game.player.pitch = 0; });
    await sleep(700);
  }
  // 単発に切り替えた時の戻り
  await page.evaluate(() => { const it = window.game.player.item; it.mode = 'semi'; window.game.player.pitch = 0; });
  await sleep(500); await rec(); await sleep(100); await page.mouse.down(); await sleep(60); await page.mouse.up(); await sleep(1200);
  const r = await take(), p0 = r[0].pitch, peak = Math.max(...r.map((s) => s.pitch)), ip = r.findIndex((s) => s.pitch === peak), end = r[r.length - 1].pitch, back = r.slice(ip).find((s) => s.pitch - end <= (peak - end) * 0.1), first = r.find((s) => s.pitch > p0 + 1e-6);
  row.semi = { riseDeg: +((peak - p0) * 180 / Math.PI).toFixed(3), returnSec: back && first ? +((back.t - first.t) / 1000).toFixed(3) : null };
  result[id] = row;
}
await context.close(); await browser.close();
const video = fs.readdirSync(out).find((f) => f.startsWith('page@'));
if (video) fs.renameSync(`${out}/${video}`, `${out}/${label}-shooting.webm`);
fs.writeFileSync(`${out}/${label}-probe.json`, JSON.stringify(result, null, 1));
console.log(JSON.stringify(result));
console.log('errors', errors.slice(0, 5));
