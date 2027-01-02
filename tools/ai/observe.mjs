// 敵AIの観察: 実ゲームで出撃し、自動操作の自分（不死身）が敵を見つけて撃つ→隠れる、を繰り返す間の敵の動きを数える。
// node tools/ai/observe.mjs URL OUT.json 地図,… 難度,… 種 秒
import { chromium } from 'playwright';
import fs from 'node:fs';
import { takeSlot } from '../slot.mjs';
const [url, out, maps = 'outskirts', tiers = 'normal', seeds = '1', secs = '240'] = process.argv.slice(2);
await takeSlot();
const B = await chromium.launch({ args: ['--use-angle=metal', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
const results = [];

const raid = async ([map, tier, secs]) => {
  const g = window.game, sl = (t) => new Promise((r) => setTimeout(r, t));
  const M = await import('/src/inventory.js'), { ITEMS } = await import('/src/items.js'), HR = await import('/src/high-rate.js');
  g.titleMenu?.dismiss?.(); g.forceControls = true; document.querySelectorAll('.gz-modal-wrap').forEach((e) => e.remove());
  const P = g.profile; P.money = 1e9; P.progress.xp = 1e7;
  const ids = 'w_hk416 md_lpvo6 md_supp556 md_mag556_40 ar_asura hm_maska rig_spider bp_frame'.split(' ');
  const w = M.newItem(ids[0]); w.mods = Object.fromEntries(ids.slice(1, 4).map((m) => [ITEMS[m].slot, M.newItem(m)]));
  P.equip.primary = w; P.equip.secondary = null; for (const id of ids.slice(4)) P.equip[ITEMS[id].type] = M.newItem(id);
  w.ammoType = 'a_556m'; w.loaded = 40; P.pockets.items.length = 0;
  if (tier === 'zetsumitsu' || tier === 'gokuhi') { P.equip.armor = M.newItem('ar_crimson'); P.equip.helmet = M.newItem('hm_crimson'); const s2 = M.newItem('w_hk416'); s2.ammoType = 'a_556m'; s2.loaded = 30; P.equip.secondary = s2; }
  g.raidOpts = { time: 'day', weather: 'clear' }; g.raidPlan = null; g.raidTierChoice = tier;
  await g.startRaid(map); await sl(2500);
  for (let i = 0; i < 200 && (g.settling || g.state !== 'raid'); i++) await sl(200);
  const step = g.updateRaid.bind(g); g.updateRaid = () => {};      // 時間は下の繰り返しだけが進める
  const R = { entry: P.entryValue(), map, tier: HR.raidTier(), bots: g.bots.bots.length, kinds: {}, shots: {}, blocked: [], mates: 0, stuck: {}, still: {}, nopath: {}, overlap: 0, yawFlip: 0, state: {}, trans: {}, boss: {}, hide: { n: 0, seen: 0 }, groundShots: 0, react: [], firstShot: [], walk: 0, kills: 0, errors: [], samples: [], blockBy: {}, hitP: 0, hitN: 0, byWho: {}, failBy: {}, pathMs: 0, blindCrouch: 0, ms: 0, stare: 0 };
  const pl = g.player, dt = 1 / 30, ph = g.phys;
  const inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
  const who = (b) => (b.K.boss ? 'boss:' + b.kind : b.escortOf ? 'escort' : b.ctl?.raider ? 'raider' : b.post ? 'post' : b.kind);
  let cur = null;
  const fp = g.nav.findPath.bind(g.nav); g.nav.findPath = (...a) => { const t0 = performance.now(), r = fp(...a); if (cur !== 'me') { R.pathMs += performance.now() - t0; inc(R.nopath, r ? 'ok' : 'fail'); if (run) inc(R.failBy, `${who(run)}|${run.state}|${r ? 'ok' : 'fail'}`); } return r; };
  let run = null; const B0 = Object.getPrototypeOf(g.bots.bots[0]), bu = B0.update; B0.update = function (d) { run = this; try { bu.call(this, d); } finally { run = null; } };
  pl.hurt = (part, res, from, by) => { if (by && by.K) { R.hitP += Math.min(200, res.dmg || 0); R.hitN++; inc(R.byWho, who(by)); } };
  const fb = g.fireBullet.bind(g); let fired = new Map();
  g.fireBullet = (o, d, am, sh, wd, fx) => {
    if (sh !== pl && fx !== false) {
      const k = who(sh), T = sh.target, D = T ? Math.hypot(T.pos.x - o.x, T.pos.z - o.z) : 30, h = ph.raycast(o.x, o.y, o.z, d.x, d.y, d.z, Math.max(1, D - 0.6));
      const S = R.shots[k] ||= { n: 0, near: 0, mid: 0, blind: 0, blindNear: 0, ground: 0, mate: 0 }; S.n++; const blind = !sh.visible; if (blind) S.blind++;
      if (h) { if (h.t < 3) { S.near++; if (blind) S.blindNear++; } else if (h.t < D * 0.6) S.mid++; if (h.box.terrain || h.ny > 0.5) S.ground++; inc(R.blockBy, `${sh.state}${sh.cov ? '/' + sh.cov.phase : ''}|${blind ? 'blind' : 'see'}|${h.t < 3 ? 'near' : h.t < D * 0.6 ? 'mid' : 'far'}`); }
      for (const m of g.bots.bots) if (m !== sh && m.alive && m.faction === sh.faction) { const x = m.pos.x - o.x, z = m.pos.z - o.z, t = x * d.x + z * d.z; if (t > 0.5 && t < D && Math.hypot(x - d.x * t, z - d.z * t) < 0.35 && Math.abs(o.y + d.y * t - m.pos.y - 1) < 0.9) { S.mate++; break; } }
      if (!fired.has(sh)) { fired.set(sh, 1); if (sh._sawAt !== undefined) R.firstShot.push(+(g.time - sh._sawAt).toFixed(2)); }
    }
    return fb(o, d, am, sh, wd, fx);
  };
  const cerr = console.error; console.error = (...a) => { R.errors.push(a.map(String).join(' ').slice(0, 200)); cerr(...a); };
  const hostile = (b) => b.alive && b.faction !== 'player', dist = (p) => Math.hypot(p.x - pl.pos.x, p.z - pl.pos.z);
  const los = (b, h = 1.2) => ph.los(pl.eye.x, pl.eye.y, pl.eye.z, b.pos.x, b.pos.y + h, b.pos.z);
  let path = null, pathT = 0, t = 0, mode = 'hunt', modeT = 0, seen = null, seenT = 0, cool = 0, reload = 0, hideP = null, focus = null, focusT = 0; const mem = new Map(); let N = 0;
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  const walk = (x, z, v) => { pathT -= dt; if (!path || pathT <= 0) { cur = 'me'; path = fp(pl.pos.x, pl.pos.z, x, z, 14000); cur = null; pathT = 1.5; } const q = path?.find((p) => dist(p) > 0.6); if (!q) return; const d = dist(q), s = Math.min(d, v * dt); pl.pos.x += (q.x - pl.pos.x) / d * s; pl.pos.z += (q.z - pl.pos.z) / d * s; pl.pos.y = ph.groundAt(pl.pos.x, pl.pos.z, 0.1, pl.pos.y + 0.8); path = path.slice(path.indexOf(q)); pl.yaw = Math.atan2(-(q.x - pl.pos.x), -(q.z - pl.pos.z)); };
  while (t < secs && g.state === 'raid') {
    const bots = g.bots.bots.filter(hostile); if (!bots.length) break;
    const vis = bots.filter((b) => dist(b.pos) < 65 && (los(b) || los(b, 1.6))).sort((a, b) => dist(a.pos) - dist(b.pos)), tgt = vis[0] || null;
    if (tgt !== seen) { seen = tgt; seenT = 0; } else seenT += dt;
    cool -= dt; modeT -= dt; focusT -= dt;
    if (reload > 0) { reload -= dt; if (reload <= 0) pl.item.loaded = 40; } else if (pl.item.loaded <= 0) reload = 2.4;
    if (mode === 'hunt') {
      if (!focus?.alive || focusT <= 0) { const L = bots.filter((b) => Math.abs(b.pos.y - pl.pos.y) < 3).sort((a, b) => dist(a.pos) - dist(b.pos)); focus = (N++ % 3 === 2 && L.find((b) => b.K.boss)) || L[0] || null; focusT = 40; }
      if (tgt && dist(tgt.pos) < 45) { if (modeT < -9) { mode = 'hide'; modeT = 14; hideP = null; path = null; } } else { modeT = Math.max(modeT, 0); if (focus) walk(focus.pos.x, focus.pos.z, 4); }
      if (tgt && seenT > 0.5 && cool <= 0 && reload <= 0) { const dx = tgt.pos.x - pl.eye.x, dz = tgt.pos.z - pl.eye.z, dy = tgt.pos.y + 1.2 - pl.eye.y, yaw = Math.atan2(-dx, -dz) + gauss() * 0.045, pitch = Math.atan2(dy, Math.hypot(dx, dz)) + gauss() * 0.045; pl.yaw = yaw; pl.pitch = pitch; pl.forward.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)); const n = pl.item.loaded; pl.fire(); if (pl.item.loaded === n) pl.item.loaded--; cool = 0.22; }
    } else {      // 見えない所へ退いて待つ: 詰める・回り込む・見失うの様子を見る
      if (!hideP) { for (const r of [4, 7, 11, 16, 22]) { for (let i = 0; i < 14 && !hideP; i++) { const a = Math.random() * 6.283, x = pl.pos.x + Math.cos(a) * r, z = pl.pos.z + Math.sin(a) * r; if (g.nav.walkable(x, z) && vis.every((b) => !ph.los(b.pos.x, b.pos.y + 1.6, b.pos.z, x, pl.pos.y + 1.3, z))) hideP = { x, z }; } if (hideP) break; } hideP ||= { x: pl.pos.x, z: pl.pos.z }; }
      if (dist(hideP) > 0.8) walk(hideP.x, hideP.z, 5);
      if (modeT <= 0) { mode = 'hunt'; modeT = 0; path = null; }
    }
    { const t0 = performance.now(); g.time += dt; step(dt); R.ms += performance.now() - t0; } t += dt;
    const H = pl.health; if (H.total < H.max) { pl.health = new H.constructor(); pl.health.bleeding = false; } pl.downed = null; pl.dead = false;
    if (g.timeLeft < 200) g.timeLeft = 900;
    for (const b of g.bots.bots) {
      if (!b.alive || b.faction === 'player') continue;
      let m = mem.get(b); if (!m) { mem.set(b, m = { st: b.state, x: b.pos.x, z: b.pos.z, wt: 0, still: 0, ov: 0, yaw: b.yaw, d: 0, tr: [] }); inc(R.kinds, who(b)); }
      const k = who(b), st = b.state; inc(R.state, st, dt);
      if (b.visible && b._sawAt === undefined) b._sawAt = g.time; if (!b.visible && g.time - b.lastSeenT > 5) { b._sawAt = undefined; fired.delete(b); }
      if (m.st !== st) { inc(R.trans, `${m.st}>${st}`); m.tr.push(t); m.st = st; }
      const v = Math.hypot(b.vel.x, b.vel.z);
      // 歩こうとしているのに進まない: 2秒で0.4m未満
      if (b.moveDir) { m.wt += dt; if (m.wt >= 2) { if (Math.hypot(b.pos.x - m.x, b.pos.z - m.z) < 0.4) { inc(R.stuck, `${k}|${st}`); if (R.samples.length < 60) R.samples.push(['stuck', k, st, +b.pos.x.toFixed(1), +b.pos.y.toFixed(1), +b.pos.z.toFixed(1), +t.toFixed(0)]); if (R.samples.length < 60 && (R.why ||= []).length < 14 && !b._why) { b._why = 1; const nv = b.mgr.nav, pp = b.path?.[b.pathI], L = ph.near(b.pos.x + b.moveDir.x * 0.4, b.pos.z + b.moveDir.z * 0.4, 0.4).filter((q) => q.y1 > b.pos.y + 0.3 && q.y0 < b.pos.y + 1.75); R.why.push({ k, st, p: [b.pos.x, b.pos.y, b.pos.z].map((q) => +q.toFixed(2)), dir: [b.moveDir.x, b.moveDir.z, b.moveDir.speed].map((q) => +q.toFixed(2)), next: pp && [+pp.x.toFixed(1), +pp.z.toFixed(1)], goal: b.goal && [+b.goal.x.toFixed(1), +b.goal.z.toFixed(1)], here: nv.walkable(b.pos.x, b.pos.z), side: !!(b.sideT > 0), boxes: L.slice(0, 3).map((q) => [q.x0, q.y0, q.z0, q.x1, q.y1, q.z1, q.noNav ? 'noNav' : ''].map((v) => (typeof v === 'number' ? +v.toFixed(2) : v)).join(',')) }); } } m.wt = 0; m.x = b.pos.x; m.z = b.pos.z; } } else { m.wt = 0; m.x = b.pos.x; m.z = b.pos.z; }
      // 棒立ち: 交戦・警戒・捜索中なのに、見えておらず、撃たず、動かない
      const busy = b.reloadT > 0 || g.time - (b.shotT ?? -9) < 0.6;
      if (['combat', 'alert', 'search', 'raid', 'cover'].includes(st) && v < 0.25 && !b.visible && !busy && !(st === 'cover') && !b.post && !(st === 'raid')) m.still += dt; else { if (m.still > 4) { const S = R.still[k] ||= { n: 0, t: 0, max: 0 }; S.n++; S.t += m.still; S.max = Math.max(S.max, +m.still.toFixed(1)); if (R.samples.length < 60) R.samples.push(['still', k, m.sst, +m.still.toFixed(1), +b.pos.x.toFixed(1), +b.pos.z.toFixed(1), +t.toFixed(0)]); } m.still = 0; } m.sst = st;
      if (b.K.boss) { const S = R.boss[b.kind] ||= { t: {}, shots: 0, dist: 0, path: 0, see: 0, vis: 0 }; inc(S.t, st, dt); S.path += v * dt; if (b.visible) S.vis += dt; }
      if (st === 'cover' && b.cov?.phase === 'hide' && b.cov.t > 0.7 && b.target === pl) { R.hide.n += dt; if (los(b, 0.9)) R.hide.seen += dt; }
      if (m.pv !== undefined && Math.abs(Math.atan2(Math.sin(b.yaw - m.yaw), Math.cos(b.yaw - m.yaw))) / dt > 7) R.yawFlip += dt; m.yaw = b.yaw; m.pv = v;
      if (st === 'combat' && !b.visible && b.crouch > 0.5 && !busy) R.blindCrouch += dt;
      if (st === 'patrol' && b.lookAt && v > 0.5) R.stare += dt;
      let near = false; for (const o of g.bots.bots) if (o !== b && o.alive && Math.abs(o.pos.y - b.pos.y) < 1 && Math.hypot(o.pos.x - b.pos.x, o.pos.z - b.pos.z) < 0.5) { near = true; break; } if (near) R.overlap += dt / 2;
      R.alive = (R.alive || 0) + dt;
    }
    if (Math.round(t * 30) % 300 === 0) await sl(0);
  }
  R.kills = pl.kills; R.t = Math.round(t); R.end = g.state; console.error = cerr;
  const q = (a, p) => a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length * p)] : null; R.firstShot = { n: R.firstShot.length, p50: q(R.firstShot, 0.5), p90: q(R.firstShot, 0.9) };
  R.hitP = Math.round(R.hitP); R.ms = Math.round(R.ms); R.pathMs = Math.round(R.pathMs);
  for (const o of [R.state, ...Object.values(R.boss).map((b) => b.t)]) for (const k in o) o[k] = Math.round(o[k]);
  return R;
};

for (const seed of seeds.split(',')) for (const map of maps.split(',')) for (const tier of tiers.split(',')) {
  const page = await (await B.newContext({ viewport: { width: 640, height: 360 } })).newPage();
  const perr = []; page.on('pageerror', (e) => perr.push(e.message.slice(0, 200)));
  await page.addInitScript((s) => { let a = s * 7919 + 17; Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, +seed);
  try { await page.goto(url); await page.waitForFunction(() => window.game?.titleMenu, null, { timeout: 90000 }); await page.waitForTimeout(1500); const r = await Promise.race([page.evaluate(raid, [map, tier, +secs]), new Promise((_, no) => { page.on('crash', () => no(new Error('ページが落ちた'))); setTimeout(() => no(new Error('時間切れ')), 300000).unref?.(); })]); r.seed = +seed; r.perr = perr; results.push(r); console.log(`${map} ${r.tier} seed${seed} ${r.t}s kills${r.kills} bots${r.bots} err${r.errors.length + perr.length} end:${r.end}`); }
  catch (e) { console.log('EXC', map, tier, e.message.slice(0, 400)); }
  fs.writeFileSync(out, JSON.stringify(results, null, 1)); await Promise.race([page.context().close(), new Promise((r) => setTimeout(r, 5000))]);
}
await B.close(); process.exit(0);
