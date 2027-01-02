// Pictures of the gear models (tools/gear/view.js).
//   node tools/gear/shot.mjs list OUT.png               what every piece of gear shows today
//   node tools/gear/shot.mjs pics JOBS.json             JOBS = [{ out, url, az, el, w, h, lod, … }]; urls are paths of this repository
import { createServer } from 'vite'; import { chromium } from 'playwright'; import fs from 'fs'; import path from 'path';
const root = path.resolve(import.meta.dirname, '../..'), [mode, arg] = process.argv.slice(2);
const sv = await createServer({ root, server: { port: 5861, hmr: false, watch: null, fs: { strict: false } }, logLevel: 'error' }); await sv.listen();
const b = await chromium.launch({ args: ['--use-angle=metal', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const p = await b.newPage({ viewport: { width: 1480, height: 900 } }); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('LOG', m.text()));
  await p.goto(sv.resolvedUrls.local[0] + 'tools/gear/view.html'); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 90000 });
  if (mode === 'list') { const L = await p.evaluate(() => window.list()); await p.waitForTimeout(800); await p.screenshot({ path: arg, fullPage: true }); const n = {}; for (const [, t, , k] of L) n[`${t} ${k}`] = (n[`${t} ${k}`] || 0) + 1; console.log(L.length, JSON.stringify(n)); }
  else for (const j of JSON.parse(fs.readFileSync(arg))) { const r = await p.evaluate((q) => window.pic(q), { ...j, out: undefined, type: j.out.endsWith('.webp') ? 'image/webp' : 'image/png' }); fs.mkdirSync(path.dirname(j.out), { recursive: true }); fs.writeFileSync(j.out, Buffer.from(r.data.split(',')[1], 'base64')); if (j.log) console.log(path.basename(j.out), 'tris', r.tris, 'calls', r.calls); }
} finally { await b.close(); await sv.close(); }
process.exit(0);
