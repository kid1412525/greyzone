// 経済の後の数を測る（中身はゲームの関数を動かした実測、プレイヤーの行動は仮定）。
// 使い方: node tools/economy/sim.mjs [--out 名前]   ECON_N=箱1種の回数（既定 800）、ECON_M=出撃の回数（既定 6000）
// 仮定は baseline.mjs（変更前の基準値）と同じにしてある。鍵の部屋は開けない。
import * as L from './lib.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const { ITEMS, LOOT_TABLES, T, Rar, HR, Inv, Base, newItem, generateLoot, prof, reseed, mean, quant, man, table, log, load, DATA, ROOT } = L;
const Bots = await load('bots.js'), Bosses = await load('bosses.js'), Bounty = await load('bounty.js'), BR = await load('boss-raid.js'), CL = await load('corpse-loot.js'), AD = await load('airdrop.js'), E = await load('economy.js');
const TIERS = HR.RAID_TIER_ORDER, TN = { normal: 'ノーマル', kimitsu: '機密', gokuhi: '極秘', zetsumitsu: '絶密' }, MAPS = ['outskirts', 'facility', 'metro', 'harbor', 'dam', 'space', 'launch'];
const N = +(process.env.ECON_N || 800), M = +(process.env.ECON_M || 6000);
const OUT = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : 'after';
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const TARGET = { normal: 330000, kimitsu: 550000, gokuhi: 1250000, zetsumitsu: 2500000 };

// ---- マップの入れ物
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'econ-')), W = {};
for (const m of MAPS) { const f = `${tmp}/${m}.json`; execFileSync(process.execPath, [ROOT + '/tools/economy/world.mjs', m, f]); W[m] = JSON.parse(fs.readFileSync(f)); }
fs.rmSync(tmp, { recursive: true });
const EXTRA = { normal: 0, kimitsu: 0.35, gokuhi: 0.7, zetsumitsu: 0.9 };

// ---- 中身の抽選
const P1 = prof(1);
/** 1品 = [売値, マス, 種類, ID]  種類: 0 ふつう / 1 鍵 / 2 現金 / 4 装備 / 6 ダイヤ・大物（500万以上） */
const GEAR = new Set(['weapon', 'armor', 'helmet', 'rig', 'backpack', 'mod']);
const rec = (it) => { const d = ITEMS[it.id], v = d.type === 'cash' ? it.count : T.sellOffers(it.grid ? { ...it, grid: null } : it, P1)[0].price; return [v, d.w * d.h, d.type === 'key' ? 1 : d.type === 'cash' ? 2 : (E.sellBase(it.id) || 0) >= 5000000 ? 6 : GEAR.has(d.type) ? 4 : 0, it.id]; };
const g = { time: 0, settings: {}, audio: { sfx() {} }, scene: { add() {} }, profile: { melee: { owned: Object.keys(ITEMS).filter((i) => ITEMS[i].type === 'melee') } } }, mgr = { game: g, group: { add() {} }, nav: null };
const POOL = {}, tableOf = (l) => l.table + (l.type === 'jacket' ? '+' : '');
const genBox = (t) => () => { const j = t.endsWith('+'), grid = generateLoot(j ? t.slice(0, -1) : t); if (j) Inv.pocketKey(grid); return grid.items.map(rec); };
const need = new Set(['jacket+', 'toolbox', 'medcase', 'weaponbox']);
for (const m of MAPS) for (const l of W[m].list) need.add(tableOf(l));
for (const tier of TIERS) {
  const Q = POOL[tier] = {}; HR.setRaidTier(tier); HR.setRaidMap('outskirts'); HR.setMeleeSeen(g.profile.melee.owned);
  const box = (k, n, f) => { reseed(`${tier}:${k}`); const a = []; for (let i = 0; i < n; i++) { HR.setHighRate(Math.random() < HR.HIGH_RATE_CHANCE); a.push(f()); } Q[k] = a; };
  for (const t of [...need].sort()) box(t, N, genBox(t));
  box('airdrop', N, () => generateLoot('airdrop').items.map(rec));
  const bp = AD.bonusPool(tier); box('airdrop*', N, () => (bp.length ? AD.withGuaranteed(generateLoot('airdrop'), pick(bp)) : generateLoot('airdrop')).items.map(rec));
  box('convoy', N, () => generateLoot('convoy', Math.random, { normal: 0, kimitsu: 2, gokuhi: 4, zetsumitsu: 5 }[tier]).items.map(rec));
  const corpse = (b) => CL.lootGrids(b.loot).flatMap((x) => x.grid.items.map(rec)), bot = (k, then) => () => { const b = new Bots.Bot(mgr, k, 0, 0); b.buildLoot(); then?.(b); return corpse(b); };
  for (const k of ['drifter', 'mercenary', 'guard']) box('c:' + k, N, bot(k));
  for (const [id, d] of Object.entries(Bosses.BOSSES)) { box('b:' + id, Math.ceil(N / 4), bot(d.kind, (b) => Bosses.BossCtl.prototype.dropLoot.call({ squad: { def: d, tier, dir: {} } }, b))); box('e:' + id, Math.ceil(N / 4), bot(d.escortKind)); }
  box('tag', 30, () => [rec(newItem((Bounty.BOUNTY_TAGS[tier] || Bounty.BOUNTY_TAGS.gokuhi).id))]);
  reseed(tier + ':case'); Q.case = []; for (let i = 0; i < Math.max(400, N); i++) { const hr = Math.random() < HR.HIGH_RATE_BOSS; HR.setHighRate(hr); Q.case.push(BR.fillCache(MAPS[i % 6], tier, hr).items.map(rec)); }
  HR.setHighRate(false);
}

// ---- 参加装備の値段（店で一番安く買う）
const LO = { normal: [1, 'w_vk5 md_reddot w_px9 ar_police hm_ball rig_chest bp_tac', [['a_9ap', 120], ['m_kit', 1], ['m_band', 2], ['m_pain', 1]]],
  kimitsu: [3, 'w_vector md_holo md_supp9 md_mag9p ar_samurai hm_fast rig_spider bp_carbon', [['a_9ss', 150], ['m_kit', 1], ['m_surg', 1], ['m_band', 2], ['m_pain', 1]]],
  gokuhi: [4, 'w_hk416 md_lpvo6 md_supp556 md_mag556_40 ar_asura hm_maska rig_spider bp_frame', [['a_556m', 180], ['m_kit3', 1], ['m_surg2', 1], ['m_band3', 1], ['m_pain3', 1]]],
  zetsumitsu: [4, 'w_m7 md_lpvo6 md_supp68 md_mag68_45 ar_asura hm_maska rig_spider bp_frame', [['a_68g', 150], ['m_kit3', 1], ['m_surg2', 1], ['m_band3', 1], ['m_pain3', 1]]] };
const KIT = {};
for (const [tier, [ll, gear, use]] of Object.entries(LO)) {
  const p = prof(ll), buy = (id) => { const o = T.bestOffer(id, p); return o ? o.unit : E.refPrice(id); }, ids = gear.split(' ');
  const bag = ITEMS[ids.at(-1)];
  KIT[tier] = { gear: ids.reduce((a, id) => a + buy(id), 0), use: use.reduce((a, [id, n]) => a + buy(id) * n, 0), ins: Math.round(ids.reduce((a, id) => a + E.refPrice(id), 0) * 0.13), repair: Math.round(ids.filter((i) => /^(ar|hm)_/.test(i)).reduce((a, id) => a + E.refPrice(id), 0) * 0.5 * 0.45), cells: bag.gw * bag.gh };
}

// ---- 出撃
const LAYER = { 初心者: { boxes: [4, 9], live: 0.30, boss: 0.03, drop: 0.15, convoy: 0.02, kill: 0.5 }, 一般: { boxes: [8, 15], live: 0.45, boss: 0.1, drop: 0.5, convoy: 0.05, kill: 0.8 }, 中級: { boxes: [12, 20], live: 0.55, boss: 0.25, drop: 0.9, convoy: 0.1, kill: 1 }, 上級: { boxes: [15, 25], live: 0.70, boss: 0.45, drop: 1.3, convoy: 0.2, kill: 1.3 }, 最上級: { boxes: [20, 30], live: 0.75, boss: 0.6, drop: 1.8, convoy: 0.3, kill: 1.6 } };
const KILL = { normal: { drifter: 2, mercenary: 0.5, guard: 0.5 }, kimitsu: { drifter: 3, mercenary: 1, guard: 1 }, gokuhi: { drifter: 3, mercenary: 2, guard: 1.5 }, zetsumitsu: { drifter: 3, mercenary: 2.5, guard: 2 } }, SECURE = { normal: 4, kimitsu: 6, gokuhi: 9, zetsumitsu: 9 };
const pois = (x) => { const f = Math.floor(x); return f + (Math.random() < x - f ? 1 : 0); }, BOSSES = Object.entries(Bosses.BOSSES);
const RED_GUN = new Set(['w_m7', 'w_mrad', 'w_kb']);
function raid(layer, tier, live, bare = false) {
  const A = LAYER[layer], Q = POOL[tier], m = pick(MAPS), all = W[m].list, open = all.filter((l) => !l.room), ex = Math.round(all.length * EXTRA[tier]), S = [];
  const n = A.boxes[0] + Math.floor(Math.random() * (A.boxes[1] - A.boxes[0] + 1)), used = new Set();
  for (let i = 0; i < n; i++) { let j, k = 0; do j = Math.floor(Math.random() * (open.length + ex)); while (used.has(j) && k++ < 20); used.add(j); let l = open[j]; if (!l) { const r = Math.random() * 7.5, t = r < 3 ? 'jacket' : r < 5 ? 'toolbox' : r < 6.5 ? 'medcase' : 'weaponbox'; l = { type: t, table: t }; } S.push(['箱', pick(Q[tableOf(l)])]); }
  for (const [k, x] of Object.entries(KILL[tier])) for (let c = pois(x * A.kill); c > 0; c--) S.push(['敵', pick(Q['c:' + k])]);
  const up = BOSSES.filter(([, d]) => (d.map || 'outskirts') === m && Math.random() < d.chance).slice(0, m === 'outskirts' ? 2 : 1); for (const [id] of up) if (Math.random() < A.boss) { S.push(['ボス', pick(Q['b:' + id])]); for (let c = 0; c < 2; c++) S.push(['ボス', pick(Q['e:' + id])]); }
  if (Math.random() < (Bounty.BOUNTY_CHANCE[tier] || 0) * A.boss) S.push(['ボス', pick(Q.tag)], ['ボス', pick(Q['c:mercenary'])]);
  { const c = A.drop / 2.45, b = Math.random() < 0.5 ? 0 : 1; [1, 1, 0.45].forEach((w, i) => { if (Math.random() < w && Math.random() < c) S.push(['空中補給', pick(Q[i === b ? 'airdrop*' : 'airdrop'])]); }); }
  if (m !== 'space' && Math.random() < A.convoy) S.push(['輸送車', pick(Q.convoy)]);
  const alive = Math.random() < live; for (let k = S.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [S[k], S[j]] = [S[j], S[k]]; }
  const seen = alive ? S : S.slice(0, Math.floor(Math.random() * (S.length + 1)));
  const K = KIT[tier], cap = ((bare ? 0 : K.cells) + 5 + 6) * 0.9, guns = {}, I = [];   // bare = 装備なし（ポケットと保護だけ）
  let keys = 0, cash = 0, v = 0, big = 0, sc = 0, su = 0, usedC = 0; const src = {};
  for (const [s, b] of seen) for (const x of b) { if (RED_GUN.has(x[3])) guns[s] = (guns[s] || 0) + 1; if (x[2] === 6) big += x[0]; else { src[s] = (src[s] || 0) + x[0]; if (x[2] === 1) keys += x[0]; else if (x[2] === 2) cash += x[0]; else I.push(x); } }
  I.sort((a, b) => b[0] / b[1] - a[0] / a[1]); for (const x of I) if (usedC + x[1] <= cap) { usedC += x[1]; v += x[0]; }
  for (const x of [...I].sort((a, b) => b[0] - a[0])) if (x[2] !== 4 && su + x[1] <= SECURE[tier]) { su += x[1]; sc += x[0]; }
  if (bare) return { alive, net: alive ? keys + cash + v : keys + sc };
  return alive ? { alive, haul: keys + cash + v, keys, big, guns, src, net: keys + cash + v - K.ins - K.use * 0.6 - K.repair } : { alive, haul: keys + sc, keys, big, guns, src, net: keys + sc - K.ins - K.gear * 0.6 - K.use };
}
const R = { seed: L.SEED, n: N, m: M, kit: KIT, raids: {}, boxes: {}, cases: {} };
function run(layer, tier, live) {
  reseed(`raid:${layer}@${live}/${tier}`);
  const a = Array.from({ length: M }, () => raid(layer, tier, live)), win = a.filter((x) => x.alive), dead = a.filter((x) => !x.alive), guns = {}, src = {};
  for (const x of a) for (const k in x.guns) guns[k] = (guns[k] || 0) + x.guns[k] * 100 / M;
  for (const x of win) for (const k in x.src) src[k] = (src[k] || 0) + x.src[k] / win.length;
  const S = (f, s) => Math.round(f(s));
  return { live, winMean: S(mean, win.map((x) => x.haul)), winMed: S((v) => quant(v, 0.5), win.map((x) => x.haul)), winBig: S(mean, win.map((x) => x.big)), keyShare: mean(win.map((x) => x.keys)) / mean(win.map((x) => x.haul)), deadNet: S(mean, dead.map((x) => x.net)), netMean: S(mean, a.map((x) => x.net)), netMed: S((v) => quant(v, 0.5), a.map((x) => x.net)), guns, src };
}
for (const tier of TIERS) {
  for (const layer of Object.keys(LAYER)) R.raids[`${layer}/${tier}`] = run(layer, tier, LAYER[layer].live);
  for (const live of [0.45, 0.5]) R.raids[`一般@${live * 100}/${tier}`] = run('一般', tier, live);
  for (const k of Object.keys(POOL[tier])) if (k !== 'case') R.boxes[`${tier}/${k}`] = Math.round(mean(POOL[tier][k].map((b) => b.reduce((s, x) => s + (x[2] === 6 ? 0 : x[0]), 0))));
  const cnt = (f) => mean(POOL[tier].case.map((b) => b.filter((x) => f(x[3])).length));
  R.cases[tier] = { redGun: cnt((id) => RED_GUN.has(id)), value: Math.round(mean(POOL[tier].case.map((b) => b.reduce((s, x) => s + (x[2] === 6 ? 0 : x[0]), 0)))) };
  const per = (k) => mean(POOL[tier][k].map((b) => b.filter((x) => RED_GUN.has(x[3])).length));
  R.cases[tier].airdrop = per('airdrop'); R.cases[tier].airdropBonus = per('airdrop*'); R.cases[tier].convoy = per('convoy');
}
if (process.argv.includes('--assets')) {
  // 資産の推移（指示書 C）。仮定: 新規 30 万。買える範囲（装備+弾薬が資産の 3 割以下）で一番高い難度へ。
  // ノーマル装備も買えない（=破産）時は、チケットありなら貸し出し装備（出費なし）、なしなら手ぶら。ダイヤは 1 出撃 0.52% で出現し、生還者は持ち帰る。
  const P = +(process.env.ECON_P || 400), AT = [10, 50, 100, 300, 500, 1000], MIN = { normal: 0, kimitsu: 300000, gokuhi: 750000, zetsumitsu: 1500000 };
  const cost = (t) => KIT[t].gear + KIT[t].use, out = [], lines = [];
  for (const layer of Object.keys(LAYER)) for (const [label, dia, free] of [['標準', true, true], ['ダイヤなし', false, true], ['無料支給なし', true, false]]) {
    reseed(`assets:${layer}:${label}`);
    const at = AT.map(() => []), recov = []; let broke = 0, deadSum = 0, deadN = 0, netSum = 0, raids = 0;
    for (let p = 0; p < P; p++) {
      let money = 300000, since = -1, was = false;
      for (let i = 1; i <= 1000; i++) {
        let tier = 'normal';
        for (const t of TIERS) if (money * 0.3 >= cost(t) && money >= MIN[t] + KIT[t].use) tier = t;
        const poor = money < cost('normal'), live = LAYER[layer].live;
        let r;
        if (poor) { was = true; if (since < 0) since = i; r = raid(layer, 'normal', live, !free); if (free) r = { alive: r.alive, net: r.alive ? r.haul : r.keys }; }
        else { if (since >= 0) { recov.push(i - since); since = -1; } r = raid(layer, tier, live); }
        let n = r.net;
        if (dia && r.alive && Math.random() < 0.0052) n += 12000000;
        money = Math.max(0, money + n); raids++; netSum += n; if (!r.alive) { deadSum += r.net; deadN++; }
        const k = AT.indexOf(i); if (k >= 0) at[k].push(money);
      }
      if (was) broke++;
    }
    const q = (a, x) => man(quant(a, x));
    lines.push([layer, label, ...at.map((a) => `${q(a, 0.5)} (${q(a, 0.1)}〜${q(a, 0.9)})`), `${Math.round((broke / P) * 100)}%`, recov.length ? quant(recov, 0.5) : '-', man(deadSum / Math.max(1, deadN)), man((netSum / raids) * 5)]);
    out.push({ layer, label, at: AT.map((n, i) => ({ n, p10: quant(at[i], 0.1), med: quant(at[i], 0.5), p90: quant(at[i], 0.9) })), broke: broke / P, recover: recov.length ? quant(recov, 0.5) : null, deadNet: deadSum / Math.max(1, deadN), perRaid: netSum / raids });
  }
  fs.writeFileSync(`${DATA}/${OUT}-assets.json`, JSON.stringify(out, null, 1));
  fs.writeFileSync(`${DATA}/${OUT}-assets.md`, `# 資産の推移（自動）\n\n\`node tools/economy/sim.mjs --assets --out ${OUT}\`。各 ${P} 人 × 1000 出撃。単位は万₵、中央値 (下位10%〜上位10%)。破産率はノーマル装備を一度でも買えなくなった人の割合。1時間あたりは 1 出撃 12 分の仮定。修理・拠点・塗装などの任意の出費は含まない。\n\n`
    + table(['層', '条件', ...AT.map((n) => `${n}回`), '破産率', '復帰（出撃・中央値）', '死亡した回の純益', '1時間あたり純益'], lines));
}
const rows = [];
for (const tier of TIERS) for (const k of [...Object.keys(LAYER), '一般@45', '一般@50']) { const r = R.raids[`${k}/${tier}`]; rows.push([TN[tier], k, man(r.winMean), man(r.winMed), man(TARGET[tier]), `${Math.round(r.keyShare * 100)}%`, man(r.deadNet), man(r.netMean), man(r.netMed)]); }
const md = `# ${OUT}: 値段と供給の後の数（自動）\n\n\`node tools/economy/sim.mjs --out ${OUT}\`。種 ${L.SEED}、箱1種 ${N} 回、出撃 ${M} 回。単位は万₵。500万以上の品とダイヤは除く。鍵の部屋は開けない仮定。\n\n`
  + table(['難度', '層', '脱出時の売上 平均', '中央値', '目標', 'うち鍵', '死亡した回の純益', '1出撃の純益 平均', '中央値'], rows)
  + '\n## 赤い銃（100出撃で生成を見る数・一般@45 / 討伐ケース1回あたり）\n\n' + table(['難度', '箱', '空中補給', '輸送車', '敵', 'ボス', '討伐ケース', '補給1つ', '確定枠の補給', '輸送車1台'], TIERS.map((t) => { const q = R.raids[`一般@45/${t}`].guns, c = R.cases[t]; return [TN[t], ...['箱', '空中補給', '輸送車', '敵', 'ボス'].map((k) => (q[k] || 0).toFixed(2)), c.redGun.toFixed(3), c.airdrop.toFixed(3), c.airdropBonus.toFixed(3), c.convoy.toFixed(3)]; }))
  + '\n## 出どころ（一般@45 の脱出時、容量で捨てる前）\n\n' + table(['難度', '箱', '敵', 'ボス', '空中補給', '輸送車'], TIERS.map((t) => [TN[t], ...['箱', '敵', 'ボス', '空中補給', '輸送車'].map((k) => man(R.raids[`一般@45/${t}`].src[k] || 0))]))
  + '\n## 箱1つの平均\n\n' + table(['箱', ...TIERS.map((t) => TN[t])], Object.keys(POOL.normal).filter((k) => k !== 'case' && !/^[be]:/.test(k)).map((k) => [k, ...TIERS.map((t) => man(R.boxes[`${t}/${k}`] ?? 0))]));
fs.writeFileSync(`${DATA}/${OUT}.json`, JSON.stringify(R, null, 1));
fs.writeFileSync(`${DATA}/${OUT}-tables.md`, md);
log(md.split('## 箱1つ')[0]);
process.exit(0);
