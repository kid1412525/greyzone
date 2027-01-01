// ボスレイドの検証（経済アップデート E）。実ゲームを自動操作で最後まで回し、生還率・時間・弾・被弾・戦利品と、かばんに入る分を測る。数値は変えない。
// 使い方: node tools/economy/boss-auto.mjs <URL ?test&testsave> <出力json> [回数] [地図] [難度]
// 自動操作は人の上手さではない（照準の誤差1.2度・気づいてから0.35秒・道なりに走る・隠れない）。生還率はこの操作での値。
import { chromium } from 'playwright';
import fs from 'node:fs';
import { takeSlot } from '../slot.mjs';
const [url, out, runs = '6', map = 'outskirts', tier = 'normal'] = process.argv.slice(2);
// GOD=1: 体力を毎回戻して最後まで戦わせる（被弾・弾・時間・戦利品を測る用。生還率は測れない）
const GOD = process.env.GOD === '1';
await takeSlot();
const B = await chromium.launch({ args: ['--use-angle=metal', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await B.newContext({ viewport: { width: 640, height: 360 } })).newPage();
let errors = 0;
page.on('pageerror', (e) => { errors++; console.log('PAGEERR', e.message.slice(0, 300)); });

const ONLY = process.env.KIT;
const KITS = {
  中級: ['w_vector md_holo md_supp9 md_mag9p ar_samurai hm_fast rig_spider bp_carbon', 'a_9ss', 400],
  上級: ['w_hk416 md_lpvo6 md_supp556 md_mag556_40 ar_asura hm_maska rig_spider bp_frame', 'a_556m', 400],
};
const raid = async ([kitName, [gear, ammo, rounds], map, tier, god]) => {
  const g = window.game, sl = (t) => new Promise((r) => setTimeout(r, t));
  const M = await import('/src/inventory.js'), BR = await import('/src/boss-raid.js'), { ITEMS } = await import('/src/items.js'), Q = await import('/src/repair.js');
  g.titleMenu?.dismiss?.(); g.forceControls = true; document.querySelectorAll('.gz-modal-wrap').forEach((e) => e.remove());
  const P = g.profile;
  P.money = 1e9; P.progress.xp = 1e7;
  const ids = gear.split(' '), mods = ids.filter((id) => ITEMS[id].type === 'mod');
  const w = M.newItem(ids[0]); w.mods = Object.fromEntries(mods.map((m) => [ITEMS[m].slot, M.newItem(m)]));
  const by = (t) => { const id = ids.find((x) => ITEMS[x].type === t); return id ? M.newItem(id) : null; };
  P.equip.primary = w; P.equip.secondary = null; P.equip.armor = by('armor'); P.equip.helmet = by('helmet'); P.equip.rig = by('rig'); P.equip.backpack = by('backpack');
  w.ammoType = ammo; w.loaded = 30;
  P.pockets.items.length = 0;
  const feeBefore = P.money;
  g.bossRaidPending = map; g.bossRaidTier = tier; g.raidOpts = { time: 'day', weather: 'clear' }; g.raidPlan = null;
  await g.startRaid(map); await sl(3000);
  for (let i = 0; i < 100 && (g.settling || g.state !== 'raid'); i++) await sl(200);
  const R = BR.bossRaidState();
  if (!R) return { error: 'boss raid did not start', state: g.state };
  const fee = feeBefore - P.money;
  const pl = g.player, dt = 1 / 30, ph = g.phys;
  let t = 0, used = 0, hurt = 0, heals = 0, healed = 0, cool = 0, seen = null, seenT = 0, calm = 0, path = null, pathT = 0, left = (god ? 3000 : rounds) - 30, reload = 0, lost = 0, jumps = 0, last = pl.health.total;
  const max = pl.health.total, gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  const hostile = (b) => b.alive && b.faction !== 'player';
  const los = (b) => ph.los(pl.eye.x, pl.eye.y, pl.eye.z, b.pos.x, b.pos.y + 1.2, b.pos.z);
  const dist = (p) => Math.hypot(p.x - pl.pos.x, p.z - pl.pos.z);
  const walk = (x, z, speed) => {
    pathT -= dt;
    if (!path || pathT <= 0) { path = g.nav.findPath(pl.pos.x, pl.pos.z, x, z, 12000); pathT = 1.5; }
    const q = path?.find((p) => dist(p) > 0.6) || { x, z };
    const d = dist(q); if (d < 0.05) return;
    const s = Math.min(d, speed * dt);
    pl.pos.x += ((q.x - pl.pos.x) / d) * s; pl.pos.z += ((q.z - pl.pos.z) / d) * s;
    pl.pos.y = q.y ?? ph.groundAt(pl.pos.x, pl.pos.z, 0.1, pl.pos.y + 0.8);
    path = path?.slice(path.indexOf(q)) ?? null;
  };
  let end = 'timeout', nan = '';
  const safe = pl.pos.clone();
  const limit = g.timeLeft;
  while (t < limit) {
    if (pl.dead || pl.downed || g.state !== 'raid') { end = 'dead'; break; }
    if (R.cleared) { end = 'cleared'; break; }
    const S = R.now, bots = g.bots.bots.filter(hostile);
    const vis = bots.filter((b) => dist(b.pos) < 70 && los(b)).sort((a, b) => dist(a.pos) - dist(b.pos));
    const boss = S?.boss?.alive ? S.boss : null;
    const tgt = boss && vis.includes(boss) && !(vis[0] && dist(vis[0].pos) < 10) ? boss : vis[0] || null;
    if (tgt !== seen) { seen = tgt; seenT = 0; } else seenT += dt;
    cool -= dt; calm = vis.length ? 0 : calm + dt;
    if (reload > 0) { reload -= dt; if (reload <= 0) { const n = Math.min(left, pl.item?.mag || 30); const m = n > 0 ? n : 0; pl.item.loaded = m; left -= m; } }
    else if (pl.item && pl.item.loaded <= 0) { if (left <= 0) { end = 'no-ammo'; break; } reload = 2.6; }
    else if (tgt && seenT >= 0.35 && cool <= 0) {
      const dx = tgt.pos.x - pl.eye.x, dz = tgt.pos.z - pl.eye.z, head = Math.random() < 0.15, dy = tgt.pos.y + (head ? 1.62 : 1.2) - pl.eye.y;
      const yaw = Math.atan2(-dx, -dz) + gauss() * 0.021, pitch = Math.atan2(dy, Math.hypot(dx, dz)) + gauss() * 0.021;
      pl.yaw = yaw; pl.pitch = pitch;
      pl.forward.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
      const before = pl.item.loaded; pl.fire(); if (pl.item.loaded === before) pl.item.loaded = before - 1; used++;
      cool = 0.14;
    }
    // 移動: 見えている敵が 35m 以内なら止まって撃つ。そうでなければ、いまのボスへ向かう
    if (!(tgt && dist(tgt.pos) < 35) && boss) walk(boss.pos.x, boss.pos.z, 4.2);
    else if (!(tgt && dist(tgt.pos) < 35) && !boss) walk(R.cache.pos.x, R.cache.pos.z, 3);
    // 手当て: 敵が2秒見えなければ、5秒かけて全快（減っていた分を薬の使用量に数える）
    if (!god && ((calm > 2 && pl.health.total < max * 0.75) || pl.health.total < max * 0.4)) { calm = -3; healed += max - pl.health.total; heals++; pl.health.reset ? pl.health.reset() : (pl.health = new pl.health.constructor()); pl.health.bleeding = false; last = pl.health.total; t += 5; g.timeLeft -= 5; }
    // 20秒ボスが見えない（道が無い・屋上など）: ボスが見える歩ける場所へ移し、その距離を走った時間を足す
    lost = boss && !vis.includes(boss) ? lost + dt : 0;
    if (lost > 20) {
      lost = 0;
      for (const r of [12, 20, 30, 45]) { let done = false; for (let i = 0; i < 16 && !done; i++) { const a = (i / 16) * 6.283, k = g.nav.nearestWalkable(boss.pos.x + Math.cos(a) * r, boss.pos.z + Math.sin(a) * r, 3); if (k < 0) continue; const c = g.nav.center(k), y = ph.groundAt(c.x, c.z, 0.1, 3); if (!ph.los(c.x, y + 1.6, c.z, boss.pos.x, boss.pos.y + 1.4, boss.pos.z)) continue; const s = Math.hypot(c.x - pl.pos.x, c.z - pl.pos.z) / 4.2; t += s; g.timeLeft -= s; pl.pos.set(c.x, y, c.z); path = null; jumps++; done = true; } if (done) break; }
    }
    // 自動操作の移動で座標が壊れたら（NaN）元へ戻す。nan に原因を残す
    if (![pl.pos.x, pl.pos.y, pl.pos.z, pl.yaw, pl.pitch].every(Number.isFinite)) { nan ||= `before update: pos=${pl.pos.toArray()} yaw=${pl.yaw} pitch=${pl.pitch} tgt=${tgt?.pos?.toArray()}`; pl.pos.copy(safe); pl.vel.set(0, 0, 0); pl.yaw = 0; pl.pitch = 0; path = null; }
    safe.copy(pl.pos);
    g.time += dt; g.updateRaid(dt);
    if (![pl.pos.x, pl.pos.y, pl.pos.z].every(Number.isFinite)) { nan ||= `after update: vel=${pl.vel.toArray()} prev=${safe.toArray()}`; pl.pos.copy(safe); pl.vel.set(0, 0, 0); }
    t += dt;
    const hp = pl.health.total; if (hp < last) hurt += last - hp; last = hp;
    if (god && hp < max) { pl.health = new pl.health.constructor(); pl.health.bleeding = false; last = pl.health.total; pl.downed = null; }
    if (Math.round(t * 30) % 300 === 0) await sl(0);
  }
  // 戦利品: 死体と報酬ケースの中身（売値。現金は額面）
  const all = [];
  const take = (it) => { if (!it) return; if (it.grid) for (const c of [...it.grid.items]) take(c); const d = ITEMS[it.id]; const bare = it.grid ? { ...it, grid: null } : it; const v = d.type === 'cash' ? it.count || 0 : M.sellValue(bare) || 0; all.push({ id: it.id, v, it: bare, type: d.type }); };
  for (const b of g.bots.bots) if (!b.alive && b.loot) { for (const it of b.loot.grid?.items || []) take(it); for (const it of b.loot.pockets?.items || []) take(it); }
  const cache = g.containers.list.find((c) => c.type === 'bosscache'); for (const it of cache?.grid?.items || []) take(it);
  // かばん: ポケット・リグ・バックパック・セキュアに、1枠あたりの値が高い順に詰める（弾の消費で空く分は数えない）
  const fresh = (gr) => (gr ? new M.Grid(gr.w, gr.h) : null);
  const bags = [fresh(P.secure), fresh(P.pockets), P.equip.backpack?.grid && fresh(P.equip.backpack.grid), P.equip.rig?.grid && fresh(P.equip.rig.grid)].filter(Boolean);
  const area = (x) => (ITEMS[x.id].w || 1) * (ITEMS[x.id].h || 1);
  let carried = 0, carriedN = 0, sec = 0, gunSlot = 0;
  for (const x of [...all].sort((a, b) => b.v / area(b) - a.v / area(a))) {
    if (!(x.v > 0)) continue;
    const slot = x.type === 'weapon' && !gunSlot;   // 空いているサブ武器の枠に銃を1本
    if (slot) { gunSlot = 1; carried += x.v; carriedN++; continue; }
    const copy = { ...x.it, rot: false };
    const where = bags.find((gr) => gr.autoAdd(copy));
    if (where) { carried += x.v; carriedN++; if (where === bags[0]) sec += x.v; }
  }
  // 脱出までの道のり（装備を持って走る想定 4.2 m/s）
  const ex = (g.extracts || []).filter((e) => e.open).map((e) => Math.hypot(e.x - pl.pos.x, e.z - pl.pos.z)).sort((a, b) => a - b)[0] ?? 150;
  const repair = ['armor', 'helmet'].reduce((s, k) => { const it = P.equip[k]; if (!it) return s; try { return s + (Q.repairQuote(it, 3)?.cost || 0); } catch (e) { return s; } }, 0);
  const cacheWorth = (cache?.grid?.items || []).reduce((s, it) => s + (ITEMS[it.id].type === 'cash' ? it.count : M.sellValue(it) || 0), 0);
  const res = { god, jumps, nan, kit: kitName, end, t: Math.round(t), bosses: R.squads.filter((q) => !q.boss.alive).length, kills: pl.kills, used, ammo, heals, healed: Math.round(healed), hurt: Math.round(hurt), fee, repair: Math.round(repair),
    drops: all.length, total: Math.round(all.reduce((s, x) => s + x.v, 0)), carried: Math.round(carried), carriedN, secure: Math.round(sec), cacheWorth: Math.round(cacheWorth), exit: Math.round(ex / 4.2) + 7, corpses: g.bots.bots.filter((b) => !b.alive && b.loot).length };
  g.endRaid(end === 'cleared' ? 'survived' : end === 'timeout' ? 'mia' : 'killed', { extractName: '検証' });
  await sl(800);
  return res;
};

const results = [];
for (const [name, kit] of Object.entries(KITS).filter(([n]) => !ONLY || n === ONLY)) {
  for (let i = 0; i < +runs; i++) {
    await page.goto(url); await page.waitForFunction(() => window.game?.titleMenu, null, { timeout: 90000 }); await page.waitForTimeout(1500);
    try { const r = await page.evaluate(raid, [name, kit, map, tier, GOD]); results.push(r); console.log(JSON.stringify(r)); }
    catch (e) { console.log('EXC', e.message.slice(0, 400)); results.push({ kit: name, error: e.message.slice(0, 200) }); }
    fs.writeFileSync(out, JSON.stringify({ map, tier, errors, results }, null, 1));
  }
}
console.log('ERRORS:', errors);
await B.close();
