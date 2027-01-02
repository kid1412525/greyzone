// 目で見る用: 上から見た動きの線(地図つき)と、実際の描画の連続写真。 node film.mjs URL OUTDIR 地図 難度 種 秒
import { chromium } from 'playwright';
import fs from 'node:fs';
import { takeSlot } from '../slot.mjs';
const [url, out, map = 'outskirts', tier = 'normal', seed = '1', secs = '40'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true }); await takeSlot();
const B = await chromium.launch({ args: ['--use-angle=metal', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] });
const page = await (await B.newContext({ viewport: { width: 960, height: 540 } })).newPage(); page.on('pageerror', (e) => console.log('PAGEERR', e.message.slice(0, 200)));
await page.addInitScript((s) => { let a = s * 7919 + 17; window._seed = (n) => { a = n * 7919; }; Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, +seed);
await page.goto(url.replace('boss=all', 'boss=none')); await page.waitForFunction(() => window.game?.titleMenu, null, { timeout: 90000 }); await page.waitForTimeout(1500);
// 場面: 自分はボスの縄張りの外の物陰へ立つ。最初の数秒だけ姿を見せ、あとは隠れる
const info = await page.evaluate(async ([map, tier, bid]) => {
  const g = window.game, sl = (t) => new Promise((r) => setTimeout(r, t)), M = await import('/src/inventory.js'), P = g.profile; g.titleMenu?.dismiss?.(); document.querySelectorAll('.gz-modal-wrap').forEach((e) => e.remove()); g.forceControls = true;
  P.equip.primary = M.newItem('w_hk416'); P.equip.primary.loaded = 30; g.raidOpts = { time: 'day', weather: 'clear' }; g.raidPlan = null; g.raidTierChoice = tier; await g.startRaid(map); await sl(2500); for (let i = 0; i < 200 && (g.settling || g.state !== 'raid'); i++) await sl(200);
  const pl = g.player; pl.hurt = () => {}; g.hud.toast = () => {};
  window._seed(5); const BO = (await import('/src/bosses.js')).BOSSES, D = BO[bid] || Object.values(BO).find((q) => (q.map || 'outskirts') === map && q.spots), S = g.bosses.spawnSquad(D.id, null, D.spots[0]), Z = S.zone, ph = g.phys; let best = null;
  for (let i = 0; i < 72 && !best; i++) { const a = i * 0.0873 * 5, r = Z.r + 9, x = Z.x + Math.sin(a) * r, z = Z.z + Math.cos(a) * r; if (!g.nav.walkable(x, z)) continue; const y = ph.groundAt(x, z, 0.1, 3) + 1.5; let n = 0; for (const b of S.members) if (ph.los(x, y, z, b.pos.x, b.pos.y + 1.4, b.pos.z)) n++; if (n < 1) continue;
    for (let j = 0; j < 20; j++) { const q = j * 0.314, hx = x + Math.sin(q) * 5, hz = z + Math.cos(q) * 5; if (g.nav.walkable(hx, hz) && S.members.every((b) => !ph.los(b.pos.x, b.pos.y + 1.5, b.pos.z, hx, y, hz))) { best = { x, z, hx, hz, y: y - 1.5 }; break; } } }
  if (!best) return null; pl.pos.set(best.x, best.y, best.z); g.bots.loud = true; window._f = { S, best, t: 0, tr: new Map(), shots: [] };
  const fb = g.fireBullet.bind(g); g.fireBullet = (o, d, a, s, w, f) => { if (s !== pl && f !== false) { const h = ph.raycast(o.x, o.y, o.z, d.x, d.y, d.z, 60); window._f.shots.push([o.x, o.z, o.x + d.x * (h ? h.t : 60), o.z + d.z * (h ? h.t : 60), h && h.t < 3 ? 1 : 0]); } return fb(o, d, a, s, w, f); };
  const up = g.updateRaid.bind(g); g.updateRaid = (dt) => { const F = window._f; F.t += dt; if (F.t > 4) { pl.pos.x = best.hx; pl.pos.z = best.hz; } else { pl.pos.x = best.x; pl.pos.z = best.z; } up(dt); for (const b of S.members) { let L = F.tr.get(b); if (!L) F.tr.set(b, L = []); L.push([b.pos.x, b.pos.z, b.alive ? b.state : 'dead']); }
    if (window._cam !== false) { const c = g.camera, m = S.members.find((b) => b.alive) || S.boss; c.position.set(Z.x + (best.x - Z.x) * 1.0, best.y + 9, Z.z + (best.z - Z.z) * 1.0); c.lookAt(Z.x + (best.x - Z.x) * 0.3, 0.5, Z.z + (best.z - Z.z) * 0.3); c.fov = 62; c.updateProjectionMatrix(); g.vm.root.visible = false; } };
  return { boss: S.def.id, n: S.members.length, Z, best };
}, [map, tier, process.env.BOSS || '']);
console.log(JSON.stringify(info)); if (!info) { await B.close(); process.exit(1); }
for (let i = 1; i <= 8; i++) { await page.waitForFunction((t) => window._f.t >= t, (+secs * i) / 8, { timeout: 240000, polling: 100 }); await page.screenshot({ path: `${out}/f${i}.jpg`, quality: 80, type: 'jpeg' }); }
const png = await page.evaluate(() => {
  const F = window._f, g = window.game, Z = F.S.zone, R = Z.r + 16, c = document.createElement('canvas'), N = 720; c.width = c.height = N; const x = c.getContext('2d'), X = (v) => ((v - Z.x + R) / (2 * R)) * N, Y = (v) => ((v - Z.z + R) / (2 * R)) * N; x.fillStyle = '#14171a'; x.fillRect(0, 0, N, N);
  x.fillStyle = '#4a4f55'; for (const b of g.phys.boxes) if (b.y1 > Z.y + 0.5 && b.y0 < Z.y + 1.6) x.fillRect(X(b.x0), Y(b.z0), Math.max(1, X(b.x1) - X(b.x0)), Math.max(1, Y(b.z1) - Y(b.z0)));
  x.strokeStyle = '#d8402e'; x.setLineDash([6, 5]); x.beginPath(); x.arc(X(Z.x), Y(Z.z), (Z.r / (2 * R)) * N, 0, 7); x.stroke(); x.setLineDash([]);
  for (const s of F.shots) { x.strokeStyle = s[4] ? 'rgba(255,60,60,.8)' : 'rgba(255,220,120,.18)'; x.beginPath(); x.moveTo(X(s[0]), Y(s[1])); x.lineTo(X(s[2]), Y(s[3])); x.stroke(); }
  let i = 0; const col = ['#ffb020', '#5ec8ff', '#7ee07e', '#e58bff', '#f5f5f5', '#ff8f70']; let moved = []; for (const [b, L] of F.tr) { x.strokeStyle = col[i++ % 6]; x.lineWidth = b.K.boss ? 3 : 2; x.beginPath(); L.forEach((p, k) => (k ? x.lineTo(X(p[0]), Y(p[1])) : x.moveTo(X(p[0]), Y(p[1])))); x.stroke(); const e = L[L.length - 1]; x.fillStyle = x.strokeStyle; x.beginPath(); x.arc(X(e[0]), Y(e[1]), 6, 0, 7); x.fill(); let d = 0; for (let k = 1; k < L.length; k++) d += Math.hypot(L[k][0] - L[k - 1][0], L[k][1] - L[k - 1][1]); moved.push(Math.round(d)); }
  x.fillStyle = '#fff'; x.beginPath(); x.arc(X(F.best.hx), Y(F.best.hz), 7, 0, 7); x.fill(); return { url: c.toDataURL(), moved, shots: F.shots.length, near: F.shots.filter((s) => s[4]).length };
});
fs.writeFileSync(`${out}/path.png`, Buffer.from(png.url.split(',')[1], 'base64')); console.log('移動m', png.moved.join(' '), '発砲', png.shots, '目の前の壁', png.near); await B.close(); process.exit(0);
