// 性能測定（docs/perf/report.md）。ビルド済みの dist を自分で配り、ヘッドレス Chromium（画面同期なし）で測る。
//   node tools/perf/measure.mjs <combat|leak|long|alloc|spike> <distDir> <out.json>
// 環境変数: MAPS=outskirts,metro  ROUNDS=3  MINUTES=8  SPEED=3（long のゲーム内時間の倍率）  BOTS=24 SIZE=1280x720 QUALITY=medium VSYNC=1（画面同期あり）
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { chromium } from 'playwright';
import { takeSlot } from '../slot.mjs';

const [mode, dist, out] = process.argv.slice(2);
const MAPS = (process.env.MAPS || 'outskirts,facility,metro,harbor,dam,launch,space').split(',');
const ROUNDS = +(process.env.ROUNDS || 3), MINUTES = +(process.env.MINUTES || 8), SPEED = +(process.env.SPEED || 3), BOTS = +(process.env.BOTS || 24);
const [W, H] = (process.env.SIZE || '1280x720').split('x').map(Number), VSYNC = !!process.env.VSYNC;
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', glb: 'model/gltf-binary', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', mp3: 'audio/mpeg', ogg: 'audio/ogg', wasm: 'application/wasm', webmanifest: 'application/manifest+json' };
const server = http.createServer((q, s) => {
  let f = path.join(path.resolve(dist), decodeURIComponent(q.url.split('?')[0]));
  if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream' }); s.end(d); });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
await takeSlot();
const browser = await chromium.launch({ args: ['--use-angle=metal', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu', ...(VSYNC ? [] : ['--disable-frame-rate-limit', '--disable-gpu-vsync']), '--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required'] });
const dead = setTimeout(() => { console.error('9 分 40 秒を超えたので打ち切る'); browser.close().finally(() => process.exit(3)); }, 580000);
const result = { mode, dist: path.basename(dist), size: `${W}x${H}`, vsync: VSYNC, load1: os.loadavg()[0].toFixed(1), errors: [] };
const save = () => fs.writeFileSync(out, JSON.stringify(result, null, 1));
try {
  const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
  page.on('pageerror', (e) => result.errors.push(String(e.message).slice(0, 200)));
  await page.addInitScript(() => {
    const live = new Set(), si = window.setInterval, ci = window.clearInterval;
    window.setInterval = (...a) => { const id = si(...a); live.add(id); return id; };
    window.clearInterval = (id) => { live.delete(id); ci(id); };
    window.__intervals = () => live.size;
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${server.address().port}/?test`);
  await page.waitForFunction(() => window.game?.hideout, null, { timeout: 120000 });
  result.bootMs = Date.now() - t0;
  await page.waitForTimeout(3000);

  await page.evaluate((quality) => {
    const g = window.game, sl = (t) => new Promise((r) => setTimeout(r, t));
    g.settings.autoQuality = false; g.settings.quality = quality || 'medium'; g.applySettings(g.settings);
    const R = g.renderer; R.info.autoReset = false;
    const P = window.__P = { cpu: [] };
    const loop = g.loop; g.loop = function () { const t = performance.now(); loop(); P.cpu.push(performance.now() - t); };   // 1 コマの JS 時間（更新＋描画命令）
    P.seed = (n) => { let s = n; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; };
    P.sortie = async (map, seed = 1) => {
      P.seed(seed); g.raidOpts = { time: 'day', weather: 'clear' }; g.raidPlan = null;
      const a = performance.now(); await g.prepareRaid(map); const b = performance.now(); g.startRaid(map); await g.uncover(); const c = performance.now();
      g.forceControls = true; g.player.hurt = () => {}; g.onPlayerDeath = () => {};   // 測定中に倒れると、以後は出撃の外を測ってしまう
      return { prepare: Math.round(b - a), total: Math.round(c - a) };
    };
    P.frames = (n, each) => new Promise((res) => {
      const F = [], C = [], T = []; let i = 0, last = null; P.cpu.length = 0;
      const f = () => {
        const t = performance.now(); if (last != null) { F.push(t - last); C.push(R.info.render.calls); T.push(R.info.render.triangles); }
        last = t; R.info.reset(); each?.(i);
        if (++i <= n) requestAnimationFrame(f); else res({ F, C, T, cpu: P.cpu.slice() });
      };
      requestAnimationFrame(f);
    });
    P.stats = (x) => {
      const q = (a, k) => [...a].sort((u, v) => u - v)[Math.min(a.length - 1, Math.floor(a.length * k))];
      const avg = (a) => a.reduce((s, v) => s + v, 0) / (a.length || 1);
      const worst = [...x.F].sort((u, v) => v - u).slice(0, Math.max(1, Math.round(x.F.length / 100)));
      return { n: x.F.length, ms: +avg(x.F).toFixed(2), med: +q(x.F, 0.5).toFixed(2), p99: +q(x.F, 0.99).toFixed(2), fps: Math.round(1000 / avg(x.F)), low1: Math.round(1000 / avg(worst)), cpuMed: +q(x.cpu, 0.5).toFixed(2), cpuP99: +q(x.cpu, 0.99).toFixed(2), calls: Math.round(avg(x.C)), tris: Math.round(avg(x.T) / 1000) };
    };
    P.crowd = (n) => {
      const p = g.player, f = p.forward, kinds = ['drifter', 'mercenary', 'guard', 'mercenary'];
      const fl = Math.hypot(f.x, f.z) || 1, fx = f.x / fl, fz = f.z / fl;
      for (let i = 0; i < n; i++) { const d = 9 + (i % 4) * 6, side = ((i % 6) - 2.5) * 3; g.bots.spawn(kinds[i % 4], p.pos.x + fx * d - fz * side, p.pos.z + fz * d + fx * side); }
    };
    P.fire = () => { const p = g.player; if (!p.item) return; p.fireCd = 0; p.item.loaded = 30; p.fire(); };
    P.counts = () => {
      let objs = 0; for (const s of [g.scene, g.viewScene]) s.traverse(() => objs++);
      return { geo: R.info.memory.geometries, tex: R.info.memory.textures, prog: R.info.programs.length, objs, dom: document.getElementsByTagName('*').length, intervals: window.__intervals(), bots: g.bots.bots.length, boxes: g.phys.boxes.length };
    };
  }, process.env.QUALITY);
  const measure = async () => {
    for (let i = 0; i < 2; i++) await cdp.send('HeapProfiler.collectGarbage');
    const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    const c = await page.evaluate(() => window.__P.counts());
    return { heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(1), nodes: m.Nodes, listeners: m.JSEventListeners, ...c };
  };

  if (mode === 'combat') {
    result.maps = {};
    for (const map of MAPS) {
      const load = await page.evaluate((m) => window.__P.sortie(m), map);
      await page.waitForTimeout(2000);
      const calm = await page.evaluate(async () => window.__P.stats(await window.__P.frames(240)));
      const crowd = await page.evaluate(async (n) => {
        const P = window.__P; P.crowd(n); await P.frames(90);
        const yaw = window.game.player.yaw;
        return { ...P.stats(await P.frames(600, (i) => { window.game.player.yaw = yaw + Math.sin(i / 60) * 0.35; if (i % 12 === 0) P.fire(); })), bots: window.game.bots.bots.length, state: window.game.state };
      }, BOTS);
      const end = await page.evaluate(async () => { const g = window.game; g.endRaid('survived', { extractName: 'test' }); await new Promise((r) => setTimeout(r, 1500)); return 1; });
      result.maps[map] = { load, calm, crowd }; save(); console.log(map, JSON.stringify(result.maps[map]));
    }
  } else if (mode === 'leak') {
    result.cycles = [{ round: 0, map: '(起動直後)', ...(await measure()) }];
    for (let r = 1; r <= ROUNDS; r++) for (const map of MAPS) {
      const load = await page.evaluate((m) => window.__P.sortie(m), map);
      await page.evaluate(async () => {
        const P = window.__P, g = window.game; P.crowd(8);
        await P.frames(120, (i) => { if (i % 6 === 0) P.fire(); if (i === 30) g.effects.explosion({ x: g.player.pos.x + 6, y: 0.2, z: g.player.pos.z + 6 }); if (i === 50) g.toggleInventory(); if (i === 80) g.toggleInventory(); });
        g.endRaid('survived', { extractName: 'test' }); await new Promise((res) => setTimeout(res, 2500));
      });
      const c = { round: r, map, load: load.total, ...(await measure()) };
      result.cycles.push(c); save(); console.log(JSON.stringify(c));
      if (Date.now() - t0 > 540000) { result.cut = true; r = ROUNDS; break; }
    }
  } else if (mode === 'long') {
    await page.evaluate((m) => window.__P.sortie(m), MAPS[0]);
    await page.evaluate((s) => { const g = window.game; g.endRaid = () => {}; g.slowMo = s; window.__P.crowd(12); }, SPEED);   // 脱出地点に入っても出撃を続ける
    result.map = MAPS[0]; result.speed = SPEED; result.buckets = [{ min: 0, ...(await measure()) }];
    const start = Date.now();
    while (Date.now() - start < MINUTES * 60000) {
      const s = await page.evaluate(async () => {
        const P = window.__P, g = window.game, F = [], C = [], T = [], cpu = [], end = performance.now() + 58000; let k = 0;
        while (performance.now() < end) {
          g.timeLeft = 1200;
          const x = await P.frames(300, (i) => { g.player.yaw += 0.004; if (i % 10 === 0) P.fire(); if (i === 100 && k % 3 === 0) g.effects.explosion({ x: g.player.pos.x + 9, y: 0.2, z: g.player.pos.z + 4 }); });
          F.push(...x.F); C.push(...x.C); T.push(...x.T); cpu.push(...x.cpu); k++;
          if (g.bots.bots.filter((b) => b.alive).length < 8) P.crowd(8);
          for (const b of g.bots.bots.filter((q) => q.alive).slice(0, 2)) b.die(g.player, 'head');   // 死体が増えていく本番と同じ形
        }
        return { ...P.stats({ F, C, T, cpu }), state: g.state, alive: g.bots.bots.filter((b) => b.alive).length };
      });
      const b = { min: Math.round((Date.now() - start) / 60000), ...s, ...(await measure()) };
      result.buckets.push(b); save(); console.log(JSON.stringify(b));
    }
  } else if (mode === 'spike') {   // 30ms を超えたコマで、時間がどこに使われたか
    result.maps = {};
    for (const map of MAPS) {
      await page.evaluate((m) => window.__P.sortie(m), map);
      result.maps[map] = await page.evaluate(async (n) => {
        const P = window.__P, g = window.game, cur = {}, rows = [];
        const wrap = (o, k, name) => { if (!o?.[k]) return; const f = o[k]; o[k] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { cur[name] = (cur[name] || 0) + performance.now() - t; } }; };
        wrap(g.bots, 'update', 'bots'); wrap(g.nav, 'findPath', 'findPath(bots内)'); wrap(g.composer, 'render', 'render'); wrap(g.effects, 'update', 'effects'); wrap(g.hud, 'update', 'hud'); wrap(g, 'stepBullets', 'bullets'); wrap(g.world, 'update', 'world'); wrap(g.audio, 'sfx', 'sfx');
        P.crowd(n); await P.frames(90);
        let prog = g.renderer.info.programs.length, slow = 0;
        for (const k in cur) delete cur[k];
        const yaw = g.player.yaw;
        const x = await P.frames(900, (i) => {
          const js = P.cpu[P.cpu.length - 1] || 0, now = g.renderer.info.programs.length;
          if (i > 0 && js > 30) { slow++; rows.push({ i, js: +js.toFixed(1), newPrograms: now - prog, ...Object.fromEntries(Object.entries(cur).map(([k, v]) => [k, +v.toFixed(1)])) }); }
          prog = now; for (const k in cur) delete cur[k];
          g.player.yaw = yaw + Math.sin(i / 60) * 0.35; if (i % 12 === 0) P.fire();
        });
        rows.sort((a, b) => b.js - a.js);
        return { slow, frames: x.F.length, worst: rows.slice(0, 12) };
      }, BOTS);
      save(); console.log(map, JSON.stringify(result.maps[map]));
      await page.evaluate(async () => { window.game.endRaid('survived', { extractName: 'test' }); await new Promise((r) => setTimeout(r, 1500)); });
    }
  } else if (mode === 'trace') {   // 長いコマの中身を Chrome のトレースで調べる（GC・GPU 待ち・関数）
    await page.evaluate((m) => window.__P.sortie(m), MAPS[0]);
    await page.evaluate(async (n) => { window.__P.crowd(n); await window.__P.frames(90); }, BOTS);
    const raw = out.replace(/\.json$/, '') + '.trace.json';
    await browser.startTracing(page, { path: raw, categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'v8', 'v8.execute', 'disabled-by-default-v8.gc', 'disabled-by-default-v8.cpu_profiler', 'blink.user_timing', 'gpu', 'toplevel'] });
    await page.evaluate(async () => { const P = window.__P, yaw = window.game.player.yaw; await P.frames(900, (i) => { performance.mark('f' + i); window.game.player.yaw = yaw + Math.sin(i / 60) * 0.35; if (i % 12 === 0) P.fire(); }); });
    await browser.stopTracing();
    result.trace = raw; save(); console.log(raw);
  } else if (mode === 'alloc') {
    await page.evaluate((m) => window.__P.sortie(m), MAPS[0]);
    await page.evaluate(async (n) => { window.__P.crowd(n); await window.__P.frames(200); }, BOTS);
    await cdp.send('HeapProfiler.enable');
    await cdp.send('HeapProfiler.startSampling', { samplingInterval: 8192, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    const frames = await page.evaluate(async () => { const P = window.__P; window.__gp = new Map(); const x = await P.frames(900, (i) => { window.game.player.yaw += 0.004; if (i % 12 === 0) P.fire(); }); return x.F.length; });
    const { profile } = await cdp.send('HeapProfiler.stopSampling');
    const by = new Map(); let total = 0;
    const walk = (n, parent) => {
      const c = n.callFrame, k = `${c.functionName || '(anon)'} ${c.url.split('/').pop()}:${c.lineNumber + 1}`;
      if (n.selfSize) { total += n.selfSize; const key = c.url ? k : `${c.functionName} <- ${parent}`; by.set(key, (by.get(key) || 0) + n.selfSize); }
      for (const ch of n.children) walk(ch, c.url ? k : parent);
    };
    walk(profile.head, '');
    result.programChecks = await page.evaluate(() => [...(window.__gp || [])].sort((a, b) => b[1] - a[1]).slice(0, 25)); for (const t of result.programChecks) console.log(t[1], t[0]);
    await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start');
    const cpuFrames = await page.evaluate(async () => { const x = await window.__P.frames(900, (i) => { window.game.player.yaw += 0.004; if (i % 12 === 0) window.__P.fire(); }); return x.F.length; });
    const { profile: cp } = await cdp.send('Profiler.stop');
    const self = new Map(), ids = new Map(cp.nodes.map((n) => [n.id, n])); let all = 0;
    for (let i = 0; i < cp.samples.length; i++) { const c = ids.get(cp.samples[i]).callFrame, k = `${c.functionName || '(anon)'} ${c.url.split('/').pop()}:${c.lineNumber + 1}`; const d = cp.timeDeltas[i] || 0; self.set(k, (self.get(k) || 0) + d); all += d; }
    result.cpu = [...self].sort((a, b) => b[1] - a[1]).slice(0, 35).map(([k, v]) => [+(v / 1000 / cpuFrames).toFixed(3), k]);
    result.cpuTotalMsPerFrame = +(all / 1000 / cpuFrames).toFixed(2); console.log('cpu ms/frame', result.cpuTotalMsPerFrame); for (const t of result.cpu) console.log(t[0], t[1]);
    result.frames = frames; result.bytesPerFrame = Math.round(total / frames);
    result.top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, v]) => [Math.round(v / frames), k]);
    save(); console.log(JSON.stringify({ frames, bytesPerFrame: result.bytesPerFrame })); for (const t of result.top) console.log(t[0], t[1]);
  }
  result.load1End = os.loadavg()[0].toFixed(1); save();
} finally { clearTimeout(dead); await browser.close(); server.close(); }
