// マップを切り替えた時に残る物を測る（BUG-009）。
//   node tools/perf/mapleak.mjs <distDir> <out.json>
// 環境変数: MAPS=dam,outskirts  ROUNDS=3  GZ_SLOT_MIN=30  SHOT=画像の置き場所  SNAP=ヒープの写し(.heapsnapshot)  QUALITY=medium
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { takeSlot } from '../slot.mjs';

const [dist, out] = process.argv.slice(2), E = process.env;
const MAPS = (E.MAPS || 'outskirts,facility,metro,harbor,dam,launch,space').split(','), ROUNDS = +(E.ROUNDS || 3);
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', glb: 'model/gltf-binary', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', mp3: 'audio/mpeg', ogg: 'audio/ogg', wasm: 'application/wasm' };
const server = http.createServer((q, s) => { let f = path.join(path.resolve(dist), decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream' }); s.end(d); }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
await takeSlot();
const browser = await chromium.launch({ args: ['--use-angle=metal', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required'] });
const R = { rows: [], errors: [] }, save = () => fs.writeFileSync(out, JSON.stringify(R, null, 1));
const dead = setTimeout(() => { console.error('時間切れ'); save(); browser.close().finally(() => process.exit(3)); }, 1500000);
try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), cdp = await page.context().newCDPSession(page);
  page.on('pageerror', (e) => R.errors.push(String(e.message).slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') R.errors.push('console: ' + m.text().slice(0, 300)); });
  await cdp.send('Performance.enable');
  await page.goto(`http://127.0.0.1:${server.address().port}/?test`);
  await page.waitForFunction(() => window.game?.hideout, null, { timeout: 120000 }); await page.waitForTimeout(4000);
  await page.evaluate((q) => { const g = game; g.settings.autoQuality = false; g.settings.quality = q; g.applySettings(g.settings); window.__W = []; }, E.QUALITY || 'medium');
  const row = async (round, map, ms) => {
    for (let i = 0; i < 3; i++) { await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(150); }
    const u = await cdp.send('Runtime.getHeapUsage');
    const c = await page.evaluate(() => { const g = game, I = g.renderer.info; let objs = 0; g.scene.traverse(() => objs++); return { geo: I.memory.geometries, tex: I.memory.textures, prog: I.programs.length, objs, oldWorlds: window.__W.filter((w) => { const x = w.deref(); return x && x !== g.world; }).map((w) => w.deref().mapId).join('+') }; });
    const r = { round, map, ...ms, heapMB: Math.round(u.usedSize / 1048576), bufMB: Math.round((u.backingStorageSize ?? 0) / 1048576), ...c }; r.totalMB = r.heapMB + r.bufMB; R.rows.push(r); save(); console.log(JSON.stringify(r));
  };
  await row(0, '起動');
  for (let k = 1; k <= ROUNDS; k++) for (const map of MAPS) {
    const ms = await page.evaluate(async (map) => {
      const g = game, a = performance.now(); g.raidOpts = { time: 'day', weather: 'clear' }; g.raidPlan = null; await g.prepareRaid(map); window.__W.push(new WeakRef(g.world)); g.startRaid(map); await g.uncover(); g.forceControls = true; g.player.hurt = () => {}; g.onPlayerDeath = () => {}; const load = Math.round(performance.now() - a);
      let last = performance.now(), worst = 0; while (performance.now() - a < load + 3500) { await new Promise(requestAnimationFrame); const t = performance.now(); worst = Math.max(worst, t - last); last = t; } return { load, worst: Math.round(worst) };      // 読み込み時間と、始まってから3.5秒の一番長い1コマ
    }, map);
    if (E.SHOT) await page.screenshot({ path: path.join(E.SHOT, `${k}周目-${map}.png`) });
    await page.evaluate(async () => { game.endRaid('survived', { extractName: 'test' }); await new Promise((r) => setTimeout(r, 2500)); });
    await row(k, map, ms);
  }
  if (E.SNAP) { const w = fs.createWriteStream(E.SNAP); cdp.on('HeapProfiler.addHeapSnapshotChunk', (m) => w.write(m.chunk)); await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false }); await new Promise((r) => w.end(r)); }
  save(); console.log('errors', R.errors.length, [...new Set(R.errors)].slice(0, 6));
} finally { clearTimeout(dead); await browser.close(); server.close(); }
