// 難しさの前後比較: 同じ場所・同じ乱数で護衛3人と向き合う。A=立ったまま20秒, B=5秒見せてから物陰で25秒。受けた弾とダメージを数える。
// node arena.mjs URL OUT.json 地図,… 難度 回数
import { chromium } from 'playwright'; import fs from 'node:fs'; import { takeSlot } from '../slot.mjs';
const [url, out, maps = 'outskirts', tier = 'normal', n = '30'] = process.argv.slice(2); await takeSlot();
const B = await chromium.launch({ args: ['--use-angle=metal', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] }), all = [];
for (const map of maps.split(',')) {
  const page = await (await B.newContext({ viewport: { width: 480, height: 270 } })).newPage(); page.on('pageerror', (e) => console.log('PAGEERR', e.message.slice(0, 200)));
  await page.addInitScript(() => { let a = 1; window._seed = (k) => { a = k * 7919 + 3; }; Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; });
  await page.goto(url.replace('boss=all', 'boss=none')); await page.waitForFunction(() => window.game?.titleMenu, null, { timeout: 90000 }); await page.waitForTimeout(1500);
  const r = await Promise.race([page.evaluate(async ([map, tier, n]) => {
    const g = window.game, sl = (t) => new Promise((r) => setTimeout(r, t)), M = await import('/src/inventory.js'), P = g.profile, HR = await import('/src/high-rate.js'); g.titleMenu?.dismiss?.(); g.forceControls = true;
    P.equip.primary = M.newItem('w_hk416'); g.raidOpts = { time: 'day', weather: 'clear' }; g.raidPlan = null; await g.startRaid(map); await sl(2500); for (let i = 0; i < 200 && (g.settling || g.state !== 'raid'); i++) await sl(200);
    HR.setRaidTier(tier); const step = g.updateRaid.bind(g); g.updateRaid = () => {}; const pl = g.player, ph = g.phys, nav = g.nav, dt = 1 / 30; let hits = 0, dmg = 0, shots = 0, T0 = 0, first = null; const o = { A: [], B: [], tier: HR.raidTier() };
    pl.hurt = (p, r) => { hits++; dmg += r.dmg || 0; if (first === null) first = g.time - T0; }; const fb = g.fireBullet.bind(g); g.fireBullet = (...a) => { if (a[3] !== pl && a[5] !== false) shots++; return fb(...a); }; g.bots.update = ((f) => function (d) { this.waveT = 0; this.raiders.update = () => {}; f.call(this, d); })(g.bots.update);
    for (let i = 0; i < n; i++) for (const mode of ['A', 'B']) {
      window._seed(1000 + i); g.bots.clear(); g.bullets = []; let pos = null, c = null, hide = null;
      for (let k = 0; k < 4000 && !pos; k++) { const a = nav.randomWalkable(Math.random, 0, 0, 110), b = nav.randomWalkable(Math.random, a.x, a.z, 36); if (!a || !b) continue; const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < 16 || d > 36) continue; const ya = ph.groundAt(a.x, a.z, 0.1, 0.6), yb = ph.groundAt(b.x, b.z, 0.1, 0.6); if (Math.abs(ya) > 1 || Math.abs(yb) > 1 || !ph.los(a.x, ya + 1.5, a.z, b.x, yb + 1.5, b.z)) continue;
        for (let j = 0; j < 24 && !hide; j++) { const q = Math.random() * 6.28, r = 3 + Math.random() * 5, x = a.x + Math.sin(q) * r, z = a.z + Math.cos(q) * r; if (nav.walkable(x, z) && !ph.los(x, ya + 1.5, z, b.x, yb + 1.5, b.z)) hide = { x, z }; } if (!hide) continue; pos = a; pos.y = ya; c = b; }
      if (!pos) continue; const G = [0, 1, 2].map((j) => g.bots.spawn('guard', c.x + (j - 1) * 2, c.z + (j % 2) * 2, { x: c.x, z: c.z, camp: true })).filter(Boolean); for (const b of G) { b.yaw = Math.atan2(pos.x - b.pos.x, pos.z - b.pos.z); b.twNades = 0; }
      g.bots.loud = true; hits = dmg = shots = 0; first = null; T0 = g.time; pl.pos.set(pos.x, pos.y, pos.z); let seen = 0;
      for (let t = 0; t < (mode === 'A' ? 20 : 30); t += dt) { const q = mode === 'B' && t > 5 ? hide : pos; pl.pos.x = q.x; pl.pos.z = q.z; pl.pos.y = ph.groundAt(q.x, q.z, 0.1, 0.8); pl.vel.set(0, 0, 0); g.time += dt; step(dt); pl.downed = null; g.timeLeft = 900; if (G.some((b) => b.visible)) seen += dt; if (mode === 'B' && t <= 5 + dt && t > 5) { hits = dmg = shots = 0; first = null; T0 = g.time; seen = 0; } }
      o[mode].push([hits, Math.round(dmg), shots, first === null ? null : +first.toFixed(1), +seen.toFixed(1)]); if (i % 5 === 0) await sl(0);
    } return o;
  }, [map, tier, +n]), new Promise((_, no) => setTimeout(() => no(new Error('時間切れ')), 500000))]).catch((e) => ({ error: e.message.slice(0, 300) }));
  all.push({ map, ...r }); fs.writeFileSync(out, JSON.stringify(all)); if (r.error) { console.log(map, r.error); continue; }
  for (const k of ['A', 'B']) { const L = r[k], s = (i) => L.reduce((a, b) => a + (b[i] ?? 0), 0), f = L.map((b) => b[3]).filter((v) => v !== null).sort((a, b) => a - b); console.log(map, r.tier, k, `回${L.length} 命中${s(0)} ダメージ${s(1)} 発砲${s(2)} 見えていた秒${Math.round(s(4))} 最初の命中(中央) ${f[f.length >> 1]} 命中した回${f.length}`); }
}
await B.close(); process.exit(0);
