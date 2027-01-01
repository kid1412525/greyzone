// 偵察情報（出撃時に払って価値の高い箱を地図に出す）の経済への影響を比べる。ゲームの挙動は変えない。
// 中身はゲームの抽選を実際に動かし、箱の位置は実際のマップ。プレイヤーの動きは仮定（下の定数）。
// 使い方: node tools/economy/intel-sim.mjs   ECON_N=箱1種の標本（800）、ECON_M=マップ×難度ごとの出撃数（4000）。docs/economy/intel.md を書く。
import * as L from './lib.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const { ITEMS, T, HR, Inv, newItem, generateLoot, prof, reseed, mean, man, table, log, load, ROOT } = L;
const E = await load('economy.js'), Bots = await load('bots.js'), Bosses = await load('bosses.js'), CL = await load('corpse-loot.js'), S = await load('sinks.js');
const TIERS = HR.RAID_TIER_ORDER, TN = { normal: 'ノーマル', kimitsu: '機密', gokuhi: '極秘', zetsumitsu: '絶密' };
const MAPS = ['outskirts', 'facility', 'metro', 'harbor', 'dam', 'space', 'launch'], MN = { outskirts: '第七物流区画', facility: '北方研究施設', metro: '霧ヶ崎旧市街', harbor: '灰浦港', dam: '灰沢ダム', space: '宇宙基地', launch: '天ノ岬射場' };
const N = +(process.env.ECON_N || 800), M = +(process.env.ECON_M || 4000);

// ---- 仮定
const SPEED = 3.0, DETOUR = 1.3, LOOT_S = 20, LOBBY_S = 120;   // 移動 m/s・直線に対する遠回り・箱1つを漁る秒数・出撃の外の時間
const BOXES = [12, 20], LIVE = 0.55, FOLLOW = 0.8;            // 偵察なしで開ける箱の数（中級）・生還率・表示された場所へ実際に向かう割合
const KILL = { normal: { drifter: 2, mercenary: 0.5, guard: 0.5 }, kimitsu: { drifter: 3, mercenary: 1, guard: 1 }, gokuhi: { drifter: 3, mercenary: 2, guard: 1.5 }, zetsumitsu: { drifter: 3, mercenary: 2.5, guard: 2 } };
const SECURE = { normal: 4, kimitsu: 6, gokuhi: 9, zetsumitsu: 9 }, EXTRA = { normal: 0, kimitsu: 0.35, gokuhi: 0.7, zetsumitsu: 0.9 };
const HIGH = 500000, RADIUS = 25, DANGER_R = 35;               // 高額品（売値）・Cの円の半径・ボスの出る場所とみなす距離
const KITS = { normal: [1, 'w_vk5 md_reddot w_px9 ar_police hm_ball rig_chest bp_tac', [['a_9ap', 120], ['m_kit', 1], ['m_band', 2], ['m_pain', 1]]],
  kimitsu: [3, 'w_vector md_holo md_supp9 md_mag9p ar_samurai hm_fast rig_spider bp_carbon', [['a_9ss', 150], ['m_kit', 1], ['m_surg', 1], ['m_band', 2], ['m_pain', 1]]],
  gokuhi: [4, 'w_hk416 md_lpvo6 md_supp556 md_mag556_40 ar_asura hm_maska rig_spider bp_frame', [['a_556m', 180], ['m_kit3', 1], ['m_surg2', 1], ['m_band3', 1], ['m_pain3', 1]]],
  zetsumitsu: [4, 'w_m7 md_lpvo6 md_supp68 md_mag68_45 ar_asura hm_maska rig_spider bp_frame', [['a_68g', 150], ['m_kit3', 1], ['m_surg2', 1], ['m_band3', 1], ['m_pain3', 1]]] };
const KIT = {};
for (const [tier, [ll, gear, use]] of Object.entries(KITS)) {
  const p = prof(ll), buy = (id) => { const o = T.bestOffer(id, p); return o ? o.unit : E.refPrice(id); }, ids = gear.split(' '), bag = ITEMS[ids.at(-1)];
  KIT[tier] = { gear: ids.reduce((a, id) => a + buy(id), 0), use: use.reduce((a, [id, n]) => a + buy(id) * n, 0), ins: Math.round(ids.reduce((a, id) => a + E.refPrice(id), 0) * 0.13), repair: Math.round(ids.filter((i) => /^(ar|hm)_/.test(i)).reduce((a, id) => a + E.refPrice(id), 0) * 0.5 * 0.45), cells: bag.gw * bag.gh };
}

// ---- マップと中身
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'econ-')), W = {};
for (const m of MAPS) { const f = `${tmp}/${m}.json`; execFileSync(process.execPath, [ROOT + '/tools/economy/world.mjs', m, f]); W[m] = JSON.parse(fs.readFileSync(f)); }
fs.rmSync(tmp, { recursive: true });
const P1 = prof(1), GEAR = new Set(['weapon', 'armor', 'helmet', 'rig', 'backpack', 'mod']);
/** [売値, マス, 装備か, ダイヤ・大物か]  大物 = 500万以上（平均が大きく揺れるので純益からは除き、取得率だけ数える） */
const rec = (it) => { const d = ITEMS[it.id], v = d.type === 'cash' ? it.count : T.sellOffers(it.grid ? { ...it, grid: null } : it, P1)[0].price; return [v, d.type === 'cash' ? 0 : d.w * d.h, GEAR.has(d.type), (E.sellBase(it.id) || 0) >= 5000000]; };
const g = { time: 0, settings: {}, audio: { sfx() {} }, scene: { add() {} }, profile: { melee: { owned: Object.keys(ITEMS).filter((i) => ITEMS[i].type === 'melee') } } }, mgr = { game: g, group: { add() {} }, nav: null };
const pick = (a) => a[Math.floor(Math.random() * a.length)], pois = (x) => { const f = Math.floor(x); return f + (Math.random() < x - f ? 1 : 0); };
const poolFor = (tier, map) => {
  const Q = {}; HR.setRaidTier(tier); HR.setRaidMap(map); HR.setMeleeSeen(g.profile.melee.owned);
  const box = (k, f) => { reseed(`intel:${map}:${tier}:${k}`); const a = []; for (let i = 0; i < N; i++) { HR.setHighRate(Math.random() < HR.HIGH_RATE_CHANCE); a.push(f()); } Q[k] = a; };
  for (const t of new Set([...W[map].list.map((l) => l.table + (l.type === 'jacket' ? '+' : '')), 'jacket+', 'toolbox', 'medcase', 'weaponbox']))
    box(t, () => { const j = t.endsWith('+'), grid = generateLoot(j ? t.slice(0, -1) : t); if (j) Inv.pocketKey(grid); return grid.items.map(rec); });
  for (const k of ['drifter', 'mercenary', 'guard']) box('c:' + k, () => { const b = new Bots.Bot(mgr, k, 0, 0); b.buildLoot(); return CL.lootGrids(b.loot).flatMap((x) => x.grid.items.map(rec)); });
  HR.setHighRate(false);
  return Q;
};

// ---- 出撃1回
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) * DETOUR / SPEED;   // 秒
const worth = (items) => items.reduce((a, x) => a + x[0], 0);
/** この出撃の箱（鍵の部屋の外）。難度の追加分は、元の箱のそばに置く */
function boxesOf(map, tier, Q, spots) {
  const base = W[map].list.filter((l) => !l.room).map((l) => ({ x: l.x, z: l.z, t: l.table + (l.type === 'jacket' ? '+' : '') }));
  for (let i = Math.round(W[map].list.length * EXTRA[tier]); i > 0; i--) { const s = pick(base), r = Math.random() * 7.5; base.push({ x: s.x + Math.random() * 4 - 2, z: s.z + Math.random() * 4 - 2, t: r < 3 ? 'jacket+' : r < 5 ? 'toolbox' : r < 6.5 ? 'medcase' : 'weaponbox' }); }
  return base.map((b) => { const items = pick(Q[b.t]); return { x: b.x, z: b.z, items, w: worth(items), danger: spots.reduce((d, s) => (Math.hypot(s.x - b.x, s.z - b.z) < DANGER_R ? Math.max(d, s.chance) : d), 0) }; });
}
/** 近い順に回る。近い3つから選ぶ（毎回同じ道にしない）。pre = 先に行く箱。予算(秒)を超えそうなら出口へ */
function walk(boxes, spawn, exit, budget, pre, rolls) {
  const left = new Set(boxes), route = []; let at = spawn, t = 0, k = 0;
  const go = (b) => { t += dist(at, b) + LOOT_S; at = b; left.delete(b); route.push({ b, t }); };
  const rest = pre.filter((b) => left.has(b));
  while (rest.length) { rest.sort((a, b) => dist(at, a) - dist(at, b)); const b = rest.shift(); if (left.has(b) && t + dist(at, b) + LOOT_S + dist(b, exit) <= budget) go(b); }
  for (;;) {
    const near = [null, null, null], d = [Infinity, Infinity, Infinity];
    for (const b of left) { const v = dist(at, b); if (v < d[2]) { let i = 2; while (i > 0 && v < d[i - 1]) { d[i] = d[i - 1]; near[i] = near[i - 1]; i--; } d[i] = v; near[i] = b; } }
    const c = near.filter(Boolean); if (!c.length) break;
    const b = c[Math.floor(rolls[k++ % rolls.length] * c.length)];
    if (t + dist(at, b) + LOOT_S + dist(b, exit) > budget) break;
    go(b);
  }
  return route;
}
/** 表示の出し方。返すのは「向かう箱」 */
const STRATS = {
  none: () => [],
  A: (bx) => [...bx].sort((a, b) => b.w - a.w).slice(0, S.INTEL_MARKS),
  B: (bx) => { const top = [...bx].sort((a, b) => b.w - a.w).slice(0, 10); for (let i = 0; i < 3; i++) { const j = i + Math.floor(Math.random() * (top.length - i)); [top[i], top[j]] = [top[j], top[i]]; } return top.slice(0, 3); },
  // 価値の合計が最も高い円を1つ表示。中の箱はどれが当たりか分からないので近い順に全部開ける
  C: (bx) => { let best = null, bv = -1; for (const c of bx) { let v = 0; for (const b of bx) if ((b.x - c.x) ** 2 + (b.z - c.z) ** 2 < RADIUS * RADIUS) v += b.w; if (v > bv) { bv = v; best = c; } } return bx.filter((b) => (b.x - best.x) ** 2 + (b.z - best.z) ** 2 < RADIUS * RADIUS); },
  // 価値を、降下地点からの遠さとボスの出やすさで割り引いて3つ
  D: (bx, spawn) => { const score = (b) => b.w / (1 + dist(spawn, b) / 60) * (1 - 0.8 * b.danger); return [...bx].sort((a, b) => score(b) - score(a)).slice(0, S.INTEL_MARKS); },
};
const KEYS = ['none', 'A', 'B', 'C', 'D'];
/** 持ち帰り: かばんの容量まで、値段/マスの高い順。死亡は保護の分だけ。大物は別に数える */
function haul(seen, tier, alive) {
  const I = []; let big = 0, cash = 0, high = 0;
  for (const b of seen) for (const x of b) { if (x[3]) big++; else if (!x[1]) cash += x[0]; else I.push(x); }
  I.sort((a, b) => b[0] / b[1] - a[0] / a[1]);
  const cap = alive ? (KIT[tier].cells + 11) * 0.9 : SECURE[tier]; let used = 0, v = alive ? cash : 0;
  for (const x of I) if ((alive || !x[2]) && used + x[1] <= cap) { used += x[1]; v += x[0]; if (x[0] >= HIGH) high++; }
  return { v, high, big };
}
function run(map, tier, Q, spots, strat, opt, i) {
  reseed(`intel:raid:${map}:${tier}:${i}`);   // どの方式も同じ出撃（箱の中身・位置・降下地点・運）で比べる
  const bx = boxesOf(map, tier, Q, spots), spawn = pick(W[map].spawns), far = W[map].exits.filter((e) => Math.hypot(e.x - spawn.x, e.z - spawn.z) > 60), exit = pick(far.length ? far : W[map].exits);
  const nWant = BOXES[0] + Math.floor(Math.random() * (BOXES[1] - BOXES[0] + 1)), rolls = Array.from({ length: 64 }, Math.random), die = Math.random(), dieAt = Math.random(), follow = Array.from({ length: 64 }, Math.random);
  const enemies = []; for (const [k, x] of Object.entries(KILL[tier])) for (let c = pois(x); c > 0; c--) enemies.push(pick(Q['c:' + k]));
  // 時間の予算 = 偵察なしで nWant 箱を回って脱出する時間。偵察ありも同じ時間で比べる
  const plain = walk(bx, spawn, exit, Infinity, [], rolls).slice(0, nWant), budget = plain.at(-1).t + dist(plain.at(-1).b, exit);
  reseed(`intel:pick:${strat}:${map}:${tier}:${i}`);
  const marks = STRATS[strat](bx, spawn);
  const pre = strat === 'C' ? (follow[0] < opt.follow ? marks : []) : marks.filter((_, j) => follow[j] < opt.follow);
  const route = walk(bx, spawn, exit, budget, pre, rolls), dangers = route.filter((r) => r.b.danger > 0).reduce((a, r) => a + r.b.danger, 0);
  // 敵の落とし物は道の途中で均等に拾う
  const events = [...route.map((r) => ({ t: r.t, items: r.b.items })), ...enemies.map((e, j) => ({ t: budget * (j + 1) / (enemies.length + 1), items: e }))].sort((a, b) => a.t - b.t);
  const alive = haul(events.map((e) => e.items), tier, true);
  const cut = dieAt * budget, dead = haul(events.filter((e) => e.t <= cut).map((e) => e.items), tier, false);
  const live = Math.max(0, opt.live * (1 - opt.hazard * dangers));
  return { alive, dead, live, dies: die >= live, budget, cut, boxes: route.length };
}
function evaluate(map, tier, Q, spots, strat, opt) {
  const K = KIT[tier], fee = strat === 'none' ? 0 : S.INTEL_FEE[tier], cost = { alive: K.ins + K.use * 0.6 + K.repair, dead: K.ins + K.gear * 0.6 + K.use };
  const acc = { aliveNet: 0, deadNet: 0, net: 0, gross: 0, haul: 0, high: 0, big: 0, sec: 0, boxes: 0 };
  for (let i = 0; i < M; i++) {
    const r = run(map, tier, Q, spots, strat, opt, i), an = r.alive.v - cost.alive - fee, dn = r.dead.v - cost.dead - fee;
    acc.aliveNet += an; acc.deadNet += dn; acc.net += r.live * an + (1 - r.live) * dn;
    acc.gross += r.live * r.alive.v + (1 - r.live) * r.dead.v;
    acc.haul += r.alive.v; acc.high += r.live * r.alive.high + (1 - r.live) * r.dead.high; acc.big += r.live * r.alive.big + (1 - r.live) * r.dead.big;
    acc.sec += LOBBY_S + r.live * r.budget + (1 - r.live) * r.cut; acc.boxes += r.boxes;
  }
  for (const k in acc) acc[k] /= M;
  acc.fee = fee; acc.hour = acc.net / acc.sec * 3600;
  return acc;
}

// ---- 全部
const BASE = { live: LIVE, follow: FOLLOW, hazard: 0 };
const SENS = [['表示へ向かう割合 50%', { follow: 0.5 }], ['表示へ向かう割合 100%', { follow: 1 }], ['ボスの場所の箱は危険（1箱ごとに生還率が下がる）', { hazard: 0.04 }]];
const res = {}, sens = {};
for (const map of MAPS) {
  const spots = Object.values(Bosses.BOSSES).filter((d) => (d.map || 'outskirts') === map).flatMap((d) => (d.spots || d.escortSpots || []).map((s) => ({ x: s.x, z: s.z, chance: d.chance })));
  for (const tier of TIERS) {
    const Q = poolFor(tier, map), key = `${map}/${tier}`;
    res[key] = Object.fromEntries(KEYS.map((s) => [s, evaluate(map, tier, Q, spots, s, BASE)]));
    for (const [name, o] of SENS) sens[`${name}|${key}`] = Object.fromEntries(KEYS.map((s) => [s, evaluate(map, tier, Q, spots, s, { ...BASE, ...o })]));
    process.stderr.write(key + ' ');
  }
}

// ---- 表
const S4 = ['A', 'B', 'C', 'D'], NAMES = { none: '使わない', A: 'A 上位3箱（現状）', B: 'B 上位10から3箱', C: 'C 高価値エリア', D: 'D 距離と危険を考慮' };
const avg = (rows, f) => mean(rows.map(f)), of = (tier, map) => Object.entries(res).filter(([k]) => (!tier || k.endsWith('/' + tier)) && (!map || k.startsWith(map + '/'))).map(([, v]) => v);
const pc = (v, d = 0) => `${(v * 100).toFixed(d)}%`, sm = (v) => (v >= 0 ? '+' : '') + man(v);
const recov = (r, s) => avg(r, (x) => x[s].gross - x.none.gross) / avg(r, (x) => x[s].fee);
const diffAt = (r, s, p) => avg(r, (x) => p * (x[s].aliveNet - x.none.aliveNet) + (1 - p) * (x[s].deadNet - x.none.deadNet));
const sumTable = TIERS.flatMap((t) => { const r = of(t); return KEYS.map((s) => [TN[t], NAMES[s], s === 'none' ? '—' : man(S.INTEL_FEE[t]), sm(avg(r, (x) => x[s].net - x.none.net)), s === 'none' ? '—' : pc(recov(r, s)), man(avg(r, (x) => x[s].haul)), avg(r, (x) => x[s].high).toFixed(2), avg(r, (x) => x[s].big).toFixed(4), man(avg(r, (x) => x[s].hour)), sm(avg(r, (x) => x[s].hour - x.none.hour)), avg(r, (x) => x[s].boxes).toFixed(1)]); });
const liveTable = TIERS.flatMap((t) => { const r = of(t); return S4.map((s) => [TN[t], NAMES[s], ...[0.3, 0.45, 0.55, 0.7].map((p) => sm(diffAt(r, s, p)))]); });
const netTable = TIERS.flatMap((t) => { const r = of(t); return KEYS.map((s) => [TN[t], NAMES[s], ...[0.3, 0.45, 0.55, 0.7].map((p) => sm(avg(r, (x) => p * x[s].aliveNet + (1 - p) * x[s].deadNet)))]); });
const mapTable = MAPS.flatMap((m) => TIERS.map((t) => { const x = res[`${m}/${t}`]; return [MN[m], TN[t], ...S4.map((s) => `${sm(x[s].net - x.none.net)}（${pc((x[s].gross - x.none.gross) / x[s].fee)}）`), sm(x.none.net), man(x.none.haul), man(x.A.haul)]; }));
const detail = MAPS.flatMap((m) => TIERS.flatMap((t) => { const x = res[`${m}/${t}`]; return KEYS.map((s) => [MN[m], TN[t], s === 'none' ? 'なし' : s, sm(x[s].net - x.none.net), s === 'none' ? '—' : pc((x[s].gross - x.none.gross) / x[s].fee), man(x[s].haul), x[s].high.toFixed(2), x[s].big.toFixed(4), man(x[s].hour)]); }));
const sensTable = SENS.flatMap(([name]) => TIERS.map((t) => { const r = Object.entries(sens).filter(([k]) => k.startsWith(name + '|') && k.endsWith('/' + t)).map(([, v]) => v); return [name, TN[t], ...S4.map((s) => `${sm(avg(r, (x) => x[s].net - x.none.net))}（${pc(recov(r, s))}）`)]; }));
const gain = (s) => TIERS.map((t) => recov(of(t), s));
fs.writeFileSync(ROOT + '/docs/economy/data/intel-tables.md', `# 偵察情報の比較（自動）\n\n\`node tools/economy/intel-sim.mjs\`。種 ${L.SEED}、箱1種 ${N}、マップ×難度×方式ごとに ${M} 出撃。単位は万₵（高額品と大物は個数/出撃）。回収率 = 偵察で増えた持ち帰り ÷ 料金（100%で元が取れる）。\n\n## 難度ごと（7マップの平均）\n\n${table(['難度', '方式', '料金', '純益の差', '回収率', '脱出時の持ち帰り', '高額品/出撃', '大物/出撃', '1時間の純益', '1時間の差', '開けた箱'], sumTable)}\n## 生還率ごとの「使わない場合との純益差」\n\n${table(['難度', '方式', '30%', '45%', '55%', '70%'], liveTable)}\n## 生還率ごとの1出撃の純益\n\n${table(['難度', '方式', '30%', '45%', '55%', '70%'], netTable)}\n## 全マップ × 全難度（純益の差（回収率））\n\n${table(['マップ', '難度', 'A', 'B', 'C', 'D', '使わない時の純益', '使わない時の持ち帰り', 'Aの持ち帰り'], mapTable)}\n## 仮定を変えた場合（純益の差（回収率））\n\n${table(['条件', '難度', 'A', 'B', 'C', 'D'], sensTable)}\n## 全組み合わせの全指標\n\n${table(['マップ', '難度', '方式', '純益の差', '回収率', '持ち帰り', '高額品', '大物', '1時間の純益'], detail)}`);
log('回収率（ノーマル〜絶密） ' + S4.map((s) => `${s}: ${gain(s).map((v) => pc(v)).join('/')}`).join('  '));
log(table(['難度', '方式', '料金', '純益の差', '回収率', '持ち帰り', '高額品', '大物', '1時間', '1時間の差', '箱'], sumTable));
log(table(['条件', '難度', 'A', 'B', 'C', 'D'], sensTable));
process.exit(0);
