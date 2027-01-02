// Gear models on a soldier of the game (tools/gear/wear.js).
//   node tools/gear/wear.mjs JOBS.json     JOBS = [{ wear: { gear: [ids], old }, pose, view, out, close, y } | { …, slices: [{ y } | { x }], out } | { …, poke: [views] }]
import { createServer } from 'vite'; import { chromium } from 'playwright'; import fs from 'fs'; import path from 'path';
const root = path.resolve(import.meta.dirname, '../..'), sv = await createServer({ root, server: { port: 5863, hmr: false, watch: null, fs: { strict: false } }, logLevel: 'error' }); await sv.listen();
const b = await chromium.launch({ args: ['--use-angle=metal', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const p = await b.newPage({ viewport: { width: 700, height: 920 } }); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => /error|warn/.test(m.type()) && console.log('LOG', m.text().slice(0, 300)));
  await p.goto(sv.resolvedUrls.local[0] + 'tools/gear/wear.html'); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 90000 }); let w = '', q = ''; const save = (f, d) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); };
  for (const j of JSON.parse(fs.readFileSync(process.argv[2]))) {
    const k = JSON.stringify(j.wear); if (k !== w) { const l = await p.evaluate((o) => window.wear(o), j.wear); if (j.log) console.log(l.join(' ')); w = k; q = ''; } const z = j.pose || '立ち'; if (z + (j.t || '') !== q) { if (j.talk) await p.evaluate(() => { window.talk = 1; }); await p.evaluate(([a, t]) => window.pose(a, t), [z, j.t]); q = z + (j.t || ''); }
    if (j.dump) fs.writeFileSync(j.dump, await p.evaluate(() => window.dump())); else if (j.slices) save(j.out, await p.evaluate((s) => window.slices(s), j.slices)); else if (j.poke) for (const v of j.poke) console.log(j.wear.gear.join('+'), z, v, JSON.stringify(await p.evaluate((v) => window.poke(v), v))); else save(j.out, await p.evaluate(([v, o]) => window.shot(v, o), [j.view, { close: j.close, y: j.y, el: j.el }]));
  }
} finally { await b.close(); await sv.close(); }
process.exit(0);
