// 鍵ごとの「鍵代を回収するのに全使用回数の何%が要るか」を、鍵あり／鍵なしの追加純益から計算する（指示書「UI 改修」4-2）。
// 同じマップ・難度・生還率で、同じ普通の箱の列に対して、鍵ありは部屋の箱の数だけ普通の箱を部屋の箱に入れ替える（探索時間は同じと置く）。
// 持ち帰りは容量あり（生還=値段/マスの高い順に詰める、死亡=途中で打ち切り、保護ポーチ4マス分だけ）。
// 「黒字になる人の割合」（全回数を使い切った人のうち、追加純益の合計が鍵代以上）は別の指標として並べる。
// 使い方: node tools/economy/keys.mjs [--out 名前]   ECON_N=箱の標本（1500）、ECON_T=試行（60000）
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import * as L from './lib.mjs';
const { ITEMS, Inv, HR, reseed, mean, man, table, log, load, ROOT, DATA } = L;
const E = await load('economy.js'), S = await load('supply.js'), { ECON_TABLE } = await load('econ-table.js');
const MAPS = ['outskirts', 'facility', 'metro', 'harbor', 'dam', 'space', 'launch'], N = +(process.env.ECON_N || 1500), T = +(process.env.ECON_T || 60000);
const OUT = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : 'keys';
const ONLY = process.env.ECON_KEYS?.split(',');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'econ-')), W = {};
for (const m of MAPS) { const f = `${tmp}/${m}.json`; execFileSync(process.execPath, [ROOT + '/tools/economy/world.mjs', m, f]); W[m] = JSON.parse(fs.readFileSync(f)); }
fs.rmSync(tmp, { recursive: true });
const CAP = (ITEMS.bp_tac.gw * ITEMS.bp_tac.gh + 5 + 6) * 0.9, SECURE = 4, UNLOCK = { normal: 1, kimitsu: 2, gokuhi: 4, zetsumitsu: 6 };
const GEAR = new Set(['weapon', 'armor', 'helmet', 'rig', 'backpack', 'mod']);
const rec = (it) => { const d = ITEMS[it.id], v = d.type === 'cash' ? it.count : Inv.sellValue(it.grid ? { ...it, grid: null } : it); return [(E.sellBase(it.id) || 0) >= 5000000 || it.id === 'l_diamond' ? 0 : v, d.w * d.h, GEAR.has(d.type) ? 1 : 0]; };
const memo = new Map();
function pool(map, tier, tbl, k, bonus, n = N) {
  const key = `${map}/${tier}/${tbl}/${k}/${JSON.stringify(bonus || 0)}/${n}`;
  if (!memo.has(key)) {
    HR.setRaidTier(tier); HR.setRaidMap(map); HR.setHighRate(false); reseed(`keys:${tier}:${tbl}`);
    memo.set(key, Array.from({ length: n }, () => { const g = Inv.generateLoot(tbl, Math.random, 0, k); if (tbl === 'jacket') Inv.pocketKey(g); Inv.roomBonus(g, bonus); return g.items.map(rec); }));
  }
  return memo.get(key);
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];
function haul(boxes, alive, cut) {
  const seen = alive ? boxes : boxes.slice(0, cut), I = seen.flat();
  I.sort((a, b) => b[0] / b[1] - a[0] / a[1]);
  let used = 0, v = 0; const cap = alive ? CAP : SECURE;
  for (const x of I) if ((alive || !x[2]) && used + x[1] <= cap) { used += x[1]; v += x[0]; }
  return v;
}
/** 1回の開錠の追加純益の分布（標本）。room = [格下げ, 倍率] */
export function extras(map, tier, roomBoxes, open, room, live, bonus, trials = T) {
  const [down, k] = room;
  const R = roomBoxes.map((x) => pool(map, tier, (down && S.DOWNGRADE[x.table]) || x.table, k, bonus));
  const O = open.map((x) => pool(map, tier, x.table, 1));
  reseed(`keys:${map}:${tier}:${live}`);
  const out = new Float64Array(trials);
  for (let t = 0; t < trials; t++) {
    const n = Math.max(R.length, 8 + Math.floor(Math.random() * 8));
    const ord = Array.from({ length: n }, () => pick(pick(O)));
    const rb = R.map((p) => pick(p));
    // 部屋の箱は出撃の中のどこかでまとめて開ける
    const at = Math.floor(Math.random() * (n - R.length + 1));
    const withKey = [...ord.slice(0, at), ...rb, ...ord.slice(at + R.length)];
    const alive = Math.random() < live, cut = Math.floor(Math.random() * (n + 1));
    out[t] = haul(withKey, alive, cut) - haul(ord, alive, cut);
  }
  return out;
}
export const TIER_ORDER = ['normal', 'kimitsu', 'gokuhi', 'zetsumitsu'];
/** cfg = { down, k, q } を省くと今の src/room-tune.js の値 */
export function keyStats(map, tier, r, price, uses, live, cfg = {}, trials = T) {
  const ti = TIER_ORDER.indexOf(tier), [d0, k0] = S.roomKOf(r.key, ti), b0 = S.roomBonusOf(r.key, ti);
  const down = cfg.down ?? d0, k = cfg.k ?? k0, q = cfg.q ?? (b0?.q || 0), th = S.THEMES[S.ROOM_THEME[r.key]];
  const boxes = W[map].list.filter((x) => x.room === r.id), open = W[map].list.filter((x) => !x.room);
  const x = extras(map, tier, boxes, open, [down, k], live, q > 0 ? { items: ti >= 3 ? th.top : ti === 2 ? th.hi : th.items, q } : null, trials), m = x.reduce((a, b) => a + b, 0) / x.length;
  const unlocks = Math.floor(uses / UNLOCK[tier]);
  reseed(`keys:life:${map}:${r.id}:${tier}`);
  let won = 0; const P = 4000;
  for (let p = 0; p < P; p++) { let s = 0; for (let i = 0; i < unlocks; i++) s += x[Math.floor(Math.random() * x.length)]; if (s >= price) won++; }
  // 回収に要る割合 = 元が取れるまでに使う回数 ÷ 全回数（難度が高いと1回の開錠で 2・4・6 回分を使う）
  return { extra: m, unlocks, pct: m > 0 ? (price * UNLOCK[tier]) / (m * uses) : Infinity, winners: unlocks ? won / P : 0, down, k, q };
}
export const KEYS = MAPS.flatMap((m) => W[m].rooms.map((r) => ({ map: m, r, key: r.key }))).filter((x) => !ONLY || ONLY.includes(x.key));
if (process.argv[1]?.endsWith('keys.mjs')) {
  const rows = [], data = [];
  const pc = (v) => (Number.isFinite(v) ? `${Math.round(v * 100)}%` : '回収不可');
  for (const { map, r, key } of KEYS) {
    const [, price, , , , uses] = ECON_TABLE[key];
    const t = TIER_ORDER.map((x) => keyStats(map, x, r, price, uses, 0.5)), low = TIER_ORDER.map((x) => keyStats(map, x, r, price, uses, 0.45));
    rows.push([map, ITEMS[key].name, man(price), uses, S.ROOM_THEME[key], ...t.map((a) => `${pc(a.pct)}（${man(a.extra)}）`), ...low.map((a) => pc(a.pct)), ...t.map((a) => pc(a.winners))]);
    data.push({ map, key, price, uses, normal50: t[0], kimitsu50: t[1], gokuhi50: t[2], zetsumitsu50: t[3], live45: low });
  }
  fs.writeFileSync(`${DATA}/${OUT}.json`, JSON.stringify(data, null, 1));
  fs.writeFileSync(`${DATA}/${OUT}.md`, `# 鍵の回収に要る使用回数の割合（自動）\n\n\`node tools/economy/keys.mjs --out ${OUT}\`。種 ${L.SEED}、箱の標本 ${N}、試行 ${T}。「追加純益」は1回の開錠で鍵なしより多く持ち帰る売値の期待値（万₵、括弧内）。「回収に要る割合」= 鍵代 × 1回で減る回数（1・2・4・6） ÷ (追加純益 × 全回数)。目標40〜50%。「黒字」は全回数を使い切った人（端数の回数は使わない）のうち合計が鍵代以上になる割合で、別の指標。500万以上の品とダイヤは除く。普通の箱と入れ替える（時間は同じ）仮定で、部屋までの移動や危険の差は入れていない。\n\n`
    + table(['マップ', '鍵', '鍵代', '回数', '部屋の組', 'ノーマル', '機密', '極秘', '絶密', '生還45% N', 'K', 'G', 'Z', '黒字 N', 'K', 'G', 'Z'], rows));
  log(fs.readFileSync(`${DATA}/${OUT}.md`, 'utf8'));
  process.exit(0);
}
