// 変更前の基準値を測る。実行: node tools/economy/baseline.mjs   （種は ECON_SEED、既定 20270101）
// 出力: docs/economy/data/prices-before.csv, baseline.json と、表を並べた baseline-tables.md（baseline.md の数字の元）。
import * as L from './lib.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const { ITEMS, LOOT_TABLES, T, Rar, HR, Inv, Mods, Ins, Rep, Base, newItem, generateLoot, pocketKey, itemValue, prof, flat, reseed, mean, quant, man, yen, table, log, load, DATA, ROOT } = L;
const Bots = await load('bots.js'), Bosses = await load('bosses.js'), Bounty = await load('bounty.js'), BR = await load('boss-raid.js'), CL = await load('corpse-loot.js'), AD = await load('airdrop.js'), COL = await load('collectibles.js'), BF = await load('boss-forge.js'), SB = await load('stash-box.js');
const TIERS = HR.RAID_TIER_ORDER, TN = { normal: 'ノーマル', kimitsu: '機密', gokuhi: '極秘', zetsumitsu: '絶密' }, MAPS = ['outskirts', 'facility', 'metro', 'harbor', 'dam', 'space'], MN = { outskirts: '旧第七物流区画', facility: '北方研究施設', metro: '霧ヶ崎旧市街', harbor: '灰浦港', dam: '灰沢ダム', space: '宇宙基地' };
const N = +(process.env.ECON_N || 1500), R = { seed: L.SEED, n: N }, MD = []; const say = (h, t) => MD.push(`## ${h}\n\n${t}`);
const CSV = new Map(L.readPrices().map((r) => [r.id, r])), GEAR = new Set(['weapon', 'armor', 'helmet', 'rig', 'backpack', 'mod']);
fs.mkdirSync(DATA, { recursive: true });

// ---------------------------------------------------------------- 値段
const P1 = prof(1), P4 = prof(4);
const sellNow = (it, p = P1) => { const d = ITEMS[it.id]; if (d.type === 'cash') return it.count; const o = it.grid ? { ...it, grid: null } : it; return flat(it.id, T.sellOffers(o, p)[0].price); };
/** 価格表の基準買取で見た額（耐久・残り回数・部品・装填弾を含む）。倍率は掛けない。 */
function sellPlan(it) {
  const d = ITEMS[it.id], r = CSV.get(it.id); if (d.type === 'cash') return it.count; let v = r?.sell || 0;
  if (d.stack) v *= it.count; if (it.dur !== undefined && d.maxDur) v *= 0.35 + 0.65 * (it.dur / d.maxDur); if (d.uses > 1 && it.uses != null) v *= Math.min(1, it.uses / d.uses);
  if (it.loaded && it.ammoType) v += (CSV.get(it.ammoType)?.sell || 0) * it.loaded; for (const m of Object.values(it.mods || {})) if (m) v += sellPlan(m); return v;
}
/** 基準価値の案: 案買値 → 備考の評価額 → 種類ごとの売値/買値の比から逆算 */
const ratio = {}; for (const r of CSV.values()) if (r.buy && r.sell) (ratio[r.cat] ||= []).push(r.sell / r.buy);
for (const k in ratio) ratio[k] = quant(ratio[k], 0.5);
const refPlan = (id) => { const r = CSV.get(id); return r ? r.buy ?? r.value ?? (r.sell ? Math.round(r.sell / (ratio[r.cat] || 0.4)) : 0) : 0; };
{
  const rows = ['ID,名称,種類,色(0-5),価値price,色の元price0,必要信頼度,買値LL1,買値LL4,売値LL1,売値LL4,使用回数'];
  for (const [id, d] of Object.entries(ITEMS)) { const it = newItem(id); if (d.type === 'weapon') it.loaded = 0; const o1 = T.bestOffer(id, P1), low = T.tradersFor(id).map((t) => T.buyUnit(t, id, P4)); const mk = d.type === 'loot' ? (await load('market.js')).marketBuyMult(d) : 1;
    rows.push([id, `"${d.name}"`, d.type, Rar.rarityOf(id), d.price, d.price0 ?? '', o1?.needLL ?? '', o1 ? Math.round(o1.unit / mk) : '', low.length ? Math.round(Math.min(...low) / mk) : '', Math.round(sellNow(it, P1)), Math.round(sellNow(it, P4)), d.uses ?? ''].join(',')); }
  fs.writeFileSync(DATA + '/prices-before.csv', rows.join('\n') + '\n');
}

// ---------------------------------------------------------------- マップの入れ物
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'econ-')), W = {};
for (const m of MAPS) { const f = `${tmp}/${m}.json`; execFileSync(process.execPath, [ROOT + '/tools/economy/world.mjs', m, f]); W[m] = JSON.parse(fs.readFileSync(f)); }
fs.rmSync(tmp, { recursive: true });
R.maps = Object.fromEntries(MAPS.map((m) => [m, { containers: W[m].list.length, locked: W[m].list.filter((l) => l.room).length, byTable: W[m].list.reduce((o, l) => { const k = (l.room ? '鍵:' : '') + l.table; o[k] = (o[k] || 0) + 1; return o; }, {}) }]));
// 絶密では金庫が全部「最高機密金庫」になる（loot.js blackSafe と同じ作り方）
const V = (await load('keys.js')).ensureVaultTable();
const blackSafe = (id) => { const z = 'zs_' + id; LOOT_TABLES[z] ||= { ...V, items: [...V.items, ...LOOT_TABLES[id].items.filter((e) => ITEMS[e[0]]?.type === 'key')] }; return z; };
const tableOf = (l, tier) => (tier === 'zetsumitsu' && l.type === 'safe' ? blackSafe(l.table) : l.table) + (l.type === 'jacket' ? '+' : '');
for (const m of MAPS) for (const l of W[m].list) tableOf(l, 'zetsumitsu'); blackSafe('safe');
const EXTRA = { normal: 0, kimitsu: 0.35, gokuhi: 0.7, zetsumitsu: 0.9 };

// ---------------------------------------------------------------- 赤の期待値（計算。抽選の重みをゲームの関数から取り、1箱あたりの期待個数を厳密に出す）
const isRed = (id) => Rar.rarityOf(id) === 5 && ITEMS[id].type !== 'key';
const redClass = (id) => (id === 'l_diamond' ? 'diamond' : { weapon: 'gun', mod: 'part', armor: 'armor', helmet: 'armor', rig: 'armor', backpack: 'armor', ammo: 'ammo', melee: 'melee' }[ITEMS[id].type] || (ITEMS[id].type === 'loot' ? 'loot' : 'other'));
function redBoost(t) {   // inventory.js redBoost と同じ式。下の検算で実際の抽選と比べる
  const tier = HR.raidTier(), target = tier === 'zetsumitsu' ? t.redBox?.gokuhi && Math.min(0.75, t.redBox.gokuhi * 1.3) : t.redBox?.[tier]; if (!target) return 1;
  let r = 0, n = 0; for (const e of t.items) { const w = HR.rateWeight(e[0], e[1]) * HR.mapRare(e[0]); if (isRed(e[0])) r += w; else n += w; } if (!(r > 0 && n > 0)) return 1;
  const [a, b] = t.rolls, box = (q) => { let s = 0; for (let k = a; k <= b; k++) s += 1 - (1 - q) ** k; return s / (b - a + 1); }; let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (box(m) < target) lo = m; else hi = m; } const q = (lo + hi) / 2; return q * n / ((1 - q) * r);
}
const _exp = new Map();
function expected(tb, tier, map, hr = false, bonus = 0) {
  const k = [tb, tier, map, hr, bonus].join(); if (_exp.has(k)) return _exp.get(k); HR.setRaidTier(tier); HR.setRaidMap(map); HR.setHighRate(hr); HR.setMeleeSeen([]);
  const t = LOOT_TABLES[tb], rk = redBoost(t), w = t.items.map((e) => HR.rateWeight(e[0], e[1]) * HR.mapRare(e[0]) * (rk !== 1 && isRed(e[0]) ? rk : 1)), sum = w.reduce((a, b) => a + b, 0), rolls = (t.rolls[0] + t.rolls[1]) / 2 + bonus + (tier === 'zetsumitsu' ? 2 : 0);
  const out = { rolls, diamond: 0, gun: 0, part: 0, armor: 0, ammo: 0, loot: 0, other: 0 }; t.items.forEach((e, i) => { if (isRed(e[0])) { const c = redClass(e[0]); out[c] = (out[c] || 0) + rolls * w[i] / sum; } }); _exp.set(k, out); return out;
}
const exMix = (tb, tier, map, bonus = 0) => { const a = expected(tb, tier, map, false, bonus), b = expected(tb, tier, map, true, bonus), h = HR.HIGH_RATE_CHANCE; return Object.fromEntries(Object.keys(a).map((k) => [k, a[k] * (1 - h) + b[k] * h])); };

// ---------------------------------------------------------------- 中身の抽選（実測: ゲームの関数をそのまま動かす）
let fails = 0; { const f = L.Grid.prototype.autoAdd; L.Grid.prototype.autoAdd = function (it) { const ok = f.call(this, it); if (!ok) fails++; return ok; }; }
/** 1品 = [今の売値, 案の売値, マス, 種類, ID]  種類: 0 ふつう / 1 鍵 / 2 現金 / 3 赤い戦利品 / 4 装備 / 5 上着のポケットの鍵 / 6 ダイヤ */
const rec = (it, pk) => { const d = ITEMS[it.id]; return [sellNow(it), sellPlan(it), d.w * d.h, it.id === 'l_diamond' ? 6 : d.type === 'key' ? (pk ? 5 : 1) : d.type === 'cash' ? 2 : GEAR.has(d.type) ? 4 : Rar.rarityOf(it.id) === 5 ? 3 : 0, it.id]; };
const POOL = {}, pick = (a) => a[Math.floor(Math.random() * a.length)], rand = (a, b) => a + Math.random() * (b - a);
const g = { time: 0, settings: {}, audio: { sfx() {} }, scene: { add() {} }, profile: { melee: { owned: Object.keys(ITEMS).filter((i) => ITEMS[i].type === 'melee') } } }, mgr = { game: g, group: { add() {} }, nav: null };
const LOST = {};
for (const tier of TIERS) {
  const Q = POOL[tier] = {}; HR.setRaidTier(tier); HR.setRaidMap('outskirts'); HR.setMeleeSeen(g.profile.melee.owned);
  const box = (k, n, f) => { reseed(`${tier}:${k}`); const a = []; fails = 0; for (let i = 0; i < n; i++) { HR.setHighRate(Math.random() < HR.HIGH_RATE_CHANCE); a.push(f()); } Q[k] = a; if (!/:|\+|\*/.test(k)) LOST[`${tier}:${k}`] = fails / n; };
  for (const t of Object.keys(LOOT_TABLES)) { if (/airdrop|convoy/.test(t)) continue; if (/^zs_/.test(t) !== (tier === 'zetsumitsu') && /^zs_/.test(t)) continue; box(t, N, () => generateLoot(t).items.map((i) => rec(i))); if (/jacket/.test(t)) box(t + '+', N, () => { const G = generateLoot(t), b = new Set(G.items); pocketKey(G); return G.items.map((i) => rec(i, !b.has(i))); }); }
  box('airdrop', N, () => generateLoot('airdrop').items.map((i) => rec(i)));
  const bp = AD.bonusPool(tier); box('airdrop*', N, () => (bp.length ? AD.withGuaranteed(generateLoot('airdrop'), pick(bp)) : generateLoot('airdrop')).items.map((i) => rec(i)));
  box('convoy', N, () => generateLoot('convoy', Math.random, { normal: 0, kimitsu: 2, gokuhi: 4, zetsumitsu: 5 }[tier]).items.map((i) => rec(i)));
  const corpse = (b) => CL.lootGrids(b.loot).flatMap((x) => x.grid.items.map((i) => rec(i))), bot = (k, then) => () => { const b = new Bots.Bot(mgr, k, 0, 0); b.buildLoot(); then?.(b); return corpse(b); };
  for (const k of ['drifter', 'mercenary', 'guard', 'boss']) box('c:' + k, N, bot(k));
  for (const [id, d] of Object.entries(Bosses.BOSSES)) { box('b:' + id, N / 3, bot(d.kind, (b) => Bosses.BossCtl.prototype.dropLoot.call({ squad: { def: d, tier, dir: {} } }, b))); box('e:' + id, N / 3, bot(d.escortKind)); }
  box('tag', 30, () => [rec(newItem((Bounty.BOUNTY_TAGS[tier] || Bounty.BOUNTY_TAGS.gokuhi).id))]);
  // 討伐戦のケース: boss-raid.js の fillCache は外に出ていないので、本文をそのまま取り出して動かす
  reseed(tier + ':case'); const fill = caseFn(); Q.case = []; for (let i = 0; i < Math.max(300, N / 2); i++) { const m = MAPS[i % 6], hr = Math.random() < HR.HIGH_RATE_BOSS; HR.setHighRate(hr); Q.case.push({ map: m, items: fill(m, tier, hr, 0).items.map((i) => rec(i)) }); }
  HR.setHighRate(false);
}
function caseFn() {
  const src = fs.readFileSync(ROOT + '/src/boss-raid.js', 'utf8'), con = (n) => src.match(new RegExp(`const ${n} = (.*?);`, 's'))[1];
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, pre = src.slice(src.indexOf('function pickRedExtra'), src.indexOf('/** Red (至宝) rewards')), body = src.slice(src.indexOf('function fillCache'), src.indexOf('function placeCache'));
  return new Function('X', `const {ITEMS,Grid,newItem,newStacks,generateLoot,redRewards,RED_EXTRA_WEIGHTS,BR_CASH_MULT,BR_COLLECT_CHANCE,brFee,COLLECT_IDS,pick,rand,shuffle}=X;const RED_EXTRA=RED_EXTRA_WEIGHTS.map(e=>e[0]),CASE_GUNS=${con('CASE_GUNS')},SOUVENIR=${con('SOUVENIR')};${pre};${body};return fillCache`)({ ...Inv, ...BR, COLLECT_IDS: COL.COLLECT_IDS, ITEMS, pick, rand, shuffle });
}
const ev = (tier, k, j = 0, f = () => true) => mean(POOL[tier][k].map((b) => b.reduce((s, x) => s + (f(x) ? x[j] : 0), 0)));
const noDia = (x) => x[3] !== 6;

// ---------------------------------------------------------------- 1) 箱ごとの期待値
{
  const keys = [...new Set(TIERS.flatMap((t) => Object.keys(POOL[t])))].filter((k) => k !== 'case' && k !== 'tag'); R.boxes = {};
  for (const k of keys) { R.boxes[k] = {}; for (const t of TIERS) if (POOL[t][k]) { const a = POOL[t][k].map((b) => b.filter(noDia).reduce((s, x) => s + x[0], 0)); const ana = LOOT_TABLES[k.replace(/[+*]$/, '')] && !/:/.test(k) ? exMix(k.replace(/[+*]$/, ''), t, 'outskirts') : null;
    R.boxes[k][t] = { mean: Math.round(mean(a)), median: Math.round(quant(a, 0.5)), p90: Math.round(quant(a, 0.9)), keys: Math.round(ev(t, k, 0, (x) => x[3] === 1 || x[3] === 5)), red: Math.round(ev(t, k, 0, (x) => x[3] === 3)), gear: Math.round(ev(t, k, 0, (x) => x[3] === 4)), diamondPer: ana ? +ana.diamond.toPrecision(3) : undefined, plan: Math.round(ev(t, k, 1, noDia)), planKeys: Math.round(ev(t, k, 1, (x) => x[3] === 1 || x[3] === 5)) }; } }
  const show = ['crate', 'toolbox', 'medcase', 'weaponbox', 'jacket+', 'filing', 'computer', 'military', 'safe', 'lk_safe', 'lk_vault', 'zs_safe', 'lk_weapons', 'lk_military', 'lk_server', 'lk_cache', 'airdrop', 'airdrop*', 'convoy', 'c:drifter', 'c:mercenary', 'c:guard', 'c:boss'], nm = { 'jacket+': '上着（ポケットの鍵を含む）', 'airdrop*': '空中補給（確定枠つき）', zs_safe: '最高機密金庫（絶密でふつうの金庫が変わる）', 'c:drifter': '流民の死体', 'c:mercenary': '傭兵の死体', 'c:guard': '警備の死体', 'c:boss': '隊長の死体', convoy: '輸送車の積荷' };
  const nameOf = (k) => nm[k] || LOOT_TABLES[k]?.name || k;
  say('箱・死体1つの平均（万₵、ダイヤを除く。今の売値）', table(['種類', ...TIERS.map((t) => TN[t] + ' 平均（中央値）'), 'うち鍵（ノーマル／絶密）'], show.map((k) => [nameOf(k), ...TIERS.map((t) => (R.boxes[k]?.[t] ? `${man(R.boxes[k][t].mean)}（${man(R.boxes[k][t].median)}）` : '—')), R.boxes[k]?.normal || R.boxes[k]?.zetsumitsu ? `${man(R.boxes[k].normal?.keys ?? 0)}／${man(R.boxes[k].zetsumitsu?.keys ?? 0)}` : '—'])));
  say('同じ中身を価格表の案売値で見た平均（万₵、ダイヤを除く。出る物・確率は今のまま）', table(['種類', ...TIERS.map((t) => TN[t]), 'うち鍵（ノーマル／絶密）'], show.map((k) => [nameOf(k), ...TIERS.map((t) => (R.boxes[k]?.[t] ? man(R.boxes[k][t].plan, 2) : '—')), R.boxes[k]?.normal || R.boxes[k]?.zetsumitsu ? `${man(R.boxes[k].normal?.planKeys ?? 0, 2)}／${man(R.boxes[k].zetsumitsu?.planKeys ?? 0, 2)}` : '—'])));
  R.lostPerBox = Object.fromEntries(Object.entries(LOST).filter(([, v]) => v > 0.005).map(([k, v]) => [k, +v.toFixed(3)]));
  say('入りきらずに黙って消えた品（1箱あたりの個数。0.05 以上だけ）', table(['難度', '箱', '個数'], Object.entries(R.lostPerBox).filter(([, v]) => v >= 0.05).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => { const [t, ...b] = k.split(':'); const id = b.join(':'); return [TN[t], `${nameOf(id)}（${id}）`, v.toFixed(2)]; })));
}
// 検算: 計算で出した赤の期待個数と、実際の抽選
{
  const rows = []; for (const [tb, tier] of [['safe', 'gokuhi'], ['lk_safe', 'gokuhi'], ['lk_vault', 'zetsumitsu'], ['military', 'zetsumitsu'], ['airdrop', 'gokuhi']]) { const e = expected(tb, tier, 'outskirts'), want = e.diamond + e.gun + e.part + e.armor + e.loot + e.other; reseed('check' + tb); HR.setRaidTier(tier); HR.setRaidMap('outskirts'); HR.setHighRate(false); let c = 0; const n = N * 10; for (let i = 0; i < n; i++) c += generateLoot(tb).items.filter((x) => isRed(x.id) && ITEMS[x.id].type !== 'ammo').length; rows.push([LOOT_TABLES[tb].name, TN[tier], want.toFixed(4), (c / n).toFixed(4), `${((c / n / want - 1) * 100).toFixed(1)}%`]); }
  R.check = rows; say(`検算：赤の期待個数（計算）と実際の抽選（${N * 10} 箱）`, table(['箱', '難度', '計算', '抽選', '差'], rows) + '\n抽選が少ないのは、入りきらずに消える品がある分と、抽選の揺れ。\n');
}

// ---------------------------------------------------------------- 2) マップ全体の赤の量（生成）と、出撃での発見・回収
const CLS = [['gun', '赤い銃'], ['part', '赤い専用部品'], ['armor', '赤い防具・バッグ'], ['loot', '赤い戦利品'], ['diamond', 'ダイヤ']];
const addTo = (o, x, k = 1) => { for (const [c] of CLS) o[c] = (o[c] || 0) + (x[c] || 0) * k; return o; };
const poolRed = (tier, k) => { const o = {}; for (const b of POOL[tier][k]) for (const x of b) if (isRed(x[4])) { const c = redClass(x[4]); o[c] = (o[c] || 0) + 1 / POOL[tier][k].length; } return o; };
{
  R.redGenerated = {}; const rows = [], roomRows = [];
  for (const tier of TIERS) for (const m of MAPS) { const open = {}, lock = {}; for (const l of W[m].list) addTo(l.room ? lock : open, exMix(tableOf(l, tier).replace('+', ''), tier, m)); const ex = W[m].list.length * EXTRA[tier]; for (const [t, w] of [['jacket', 3], ['toolbox', 2], ['medcase', 1.5], ['weaponbox', 1]]) addTo(open, exMix(t, tier, m), ex * w / 7.5); const drop = addTo(addTo({}, exMix('airdrop', tier, m), 1.45), poolRed(tier, 'airdrop*')); R.redGenerated[`${tier}/${m}`] = { open, lock, drop }; }
  for (const tier of TIERS) { const A = (k, c) => mean(MAPS.map((m) => R.redGenerated[`${tier}/${m}`][k][c] || 0)); rows.push([TN[tier], ...CLS.map(([c]) => `${(A('open', c) * 100).toFixed(c === 'diamond' ? 2 : 1)}／${(A('lock', c) * 100).toFixed(c === 'diamond' ? 2 : 1)}／${(A('drop', c) * 100).toFixed(c === 'diamond' ? 2 : 1)}`)]); }
  say('100出撃で生成される赤の数（6マップの平均。鍵なしの箱／鍵の部屋／空中補給3便）', table(['難度', ...CLS.map((c) => c[1])], rows) + '\n計算で出した値。プレイヤーが開けるかどうかは関係ない。敵・ボス・輸送車・討伐戦は下の表。\n');
  const src = ['airdrop', 'airdrop*', 'convoy', 'c:drifter', 'c:mercenary', 'c:guard']; R.redPer = {}; for (const t of TIERS) { const o = R.redPer[t] = {}; for (const k of src) o[k] = poolRed(t, k); const B = Object.keys(Bosses.BOSSES); o['ボス1体'] = {}; for (const b of B) addTo(o['ボス1体'], poolRed(t, 'b:' + b), 1 / B.length); o['ボスの護衛1人'] = {}; for (const b of B) addTo(o['ボスの護衛1人'], poolRed(t, 'e:' + b), 1 / B.length); o['討伐戦のケース'] = {}; for (const c of POOL[t].case) for (const x of c.items) if (isRed(x[4])) { const k = redClass(x[4]); o['討伐戦のケース'][k] = (o['討伐戦のケース'][k] || 0) + 1 / POOL[t].case.length; } }
  const sn = { airdrop: '空中補給', 'airdrop*': '空中補給（確定枠つき）', convoy: '輸送車', 'c:drifter': '流民', 'c:mercenary': '傭兵', 'c:guard': '警備' };
  say('1つ・1人あたりの赤の数（×100。赤い銃／専用部品／防具・バッグ／戦利品）', table(['出どころ', ...TIERS.map((t) => TN[t])], [...src, 'ボス1体', 'ボスの護衛1人', '討伐戦のケース'].map((k) => [sn[k] || k, ...TIERS.map((t) => ['gun', 'part', 'armor', 'loot'].map((c) => ((R.redPer[t][k][c] || 0) * 100).toFixed(1)).join('／'))])) + '\n実測（抽選を動かした）。\n');
}

// ---------------------------------------------------------------- 3) 装備一式と参加条件
const LO = {
  normal: { ll: 1, w: 'w_vk5', mods: { sight: 'md_reddot' }, w2: 'w_px9', armor: 'ar_police', helmet: 'hm_ball', rig: 'rig_chest', bag: 'bp_tac', ammo: ['a_9ap', 120], meds: [['m_kit', 1], ['m_band', 2], ['m_pain', 1]] },
  kimitsu: { ll: 3, w: 'w_vector', mods: { sight: 'md_holo', muzzle: 'md_supp9', mag: 'md_mag9p' }, armor: 'ar_samurai', helmet: 'hm_fast', rig: 'rig_spider', bag: 'bp_carbon', ammo: ['a_9ss', 150], meds: [['m_kit', 1], ['m_surg', 1], ['m_band', 2], ['m_pain', 1]] },
  gokuhi: { ll: 4, w: 'w_hk416', mods: { sight: 'md_lpvo6', muzzle: 'md_supp556', mag: 'md_mag556_40' }, armor: 'ar_asura', helmet: 'hm_maska', rig: 'rig_spider', bag: 'bp_frame', ammo: ['a_556m', 180], meds: [['m_kit3', 1], ['m_surg2', 1], ['m_band3', 1], ['m_pain3', 1]] },
  zetsumitsu: { ll: 4, w: 'w_m7', mods: { sight: 'md_lpvo6', muzzle: 'md_supp68', mag: 'md_mag68_45' }, armor: 'ar_asura', helmet: 'hm_maska', rig: 'rig_spider', bag: 'bp_frame', ammo: ['a_68g', 150], meds: [['m_kit3', 1], ['m_surg2', 1], ['m_band3', 1], ['m_pain3', 1]] },
};
const KIT = {}, NEWMIN = { normal: 0, kimitsu: 300000, gokuhi: 750000, zetsumitsu: 1500000 };
for (const [tier, o] of Object.entries(LO)) {
  const p = prof(o.ll), lowest = (id) => Math.min(...T.tradersFor(id).map((t) => T.buyUnit(t, id, p))), ids = [o.w, ...Object.values(o.mods), ...(o.w2 ? [o.w2] : []), o.armor, o.helmet, o.rig, o.bag], use = [o.ammo, ...o.meds];
  const w = newItem(o.w, { loaded: 0 }); w.mods = Object.fromEntries(Object.entries(o.mods).map(([s, m]) => [s, newItem(m)])); p.equip.primary = w; if (o.w2) p.equip.secondary = newItem(o.w2, { loaded: 0 }); for (const [s, id] of [['armor', o.armor], ['helmet', o.helmet], ['rig', o.rig], ['backpack', o.bag]]) p.equip[s] = newItem(id); Base.ensureBase(p);
  const half = [p.equip.armor, p.equip.helmet], repNow = half.reduce((a, it) => a + Rep.repairQuote({ ...it, dur: ITEMS[it.id].maxDur * 0.5 }, 1).cost, 0), d = ITEMS[o.bag];
  const gearPlan = ids.reduce((a, id) => a + refPlan(id), 0), disc = [0, 0, 0.03, 0.06, 0.1][o.ll];
  KIT[tier] = { now: { gear: ids.reduce((a, id) => a + lowest(id), 0), use: use.reduce((a, [id, n]) => a + lowest(id) * n, 0), entry: p.entryValue(), ins: Ins.insurableSlots(p).reduce((a, r) => a + r.fee, 0), repair: repNow }, plan: { gear: Math.round(gearPlan * (1 - disc)), use: Math.round(use.reduce((a, [id, n]) => a + refPlan(id) * n, 0) * (1 - disc)), entry: gearPlan, ins: Math.round(gearPlan * 0.13), repair: Math.round((refPlan(o.armor) + refPlan(o.helmet)) * 0.5 * 0.375) }, cells: d.gw * d.gh, ids };
}
R.kit = KIT;
say('難度ごとの代表装備と参加条件（万₵）', table(['難度', '主な装備', '一式の買値 今', '参加判定額 今（条件）', '一式の買値 案', '参加判定額 案（条件）'], TIERS.map((t) => [TN[t], LO[t].ids?.join(' ') || KIT[t].ids.slice(0, 1).concat(KIT[t].ids.slice(-4)).map((i) => ITEMS[i].short || ITEMS[i].name).join('・'), man(KIT[t].now.gear), `${man(KIT[t].now.entry)}（${man(HR.RAID_TIERS[t].min)}）`, man(KIT[t].plan.gear), `${man(KIT[t].plan.entry)}（${man(NEWMIN[t])}）`])) + '\n');
// 信頼度ごとに、店の品だけで届く参加判定額の上限（案の値段。赤い銃は LL4 だけ、赤い専用部品は今どおり店にある前提）
{
  const guns = Object.keys(ITEMS).filter((id) => ITEMS[id].type === 'weapon' && T.tradersFor(id).length), mods = Object.keys(ITEMS).filter((id) => ITEMS[id].type === 'mod' && T.tradersFor(id).length), rows = []; R.reach = {};
  for (const ll of [1, 2, 3, 4]) { const ok = (id) => (Rar.rarityOf(id) === 5 && ITEMS[id].type === 'weapon' ? ll === 4 : T.tradersFor(id).some((t) => T.itemLL(t, id) <= ll)), top = (t) => Object.keys(ITEMS).filter((id) => ITEMS[id].type === t && T.tradersFor(id).length && ok(id)).sort((a, b) => refPlan(b) - refPlan(a))[0];
    const gun = guns.filter(ok).map((id) => { const w = newItem(id); let v = refPlan(id); for (const s of Mods.MOD_SLOTS) v += Math.max(0, ...mods.filter((m) => ok(m) && ITEMS[m].slot === s && Mods.modFits(w, m)).map(refPlan)); return [id, v]; }).sort((a, b) => b[1] - a[1])[0], worn = ['armor', 'helmet', 'rig', 'backpack'].map(top), wv = worn.reduce((a, id) => a + refPlan(id), 0);
    R.reach[ll] = { gun, worn, one: gun[1] + wv, two: gun[1] * 2 + wv }; rows.push([`LL${ll}`, ITEMS[gun[0]].short || ITEMS[gun[0]].name, man(gun[1]), man(wv), man(gun[1] + wv), man(gun[1] * 2 + wv)]); }
  say('信頼度ごとに、店の品だけで届く参加判定額の上限（案の値段、万₵）', table(['全商人の信頼度', '一番高い銃', '銃＋全部の部品', '防具・頭・リグ・バッグ', '銃1丁の合計', '銃2丁の合計'], rows) + '\n条件の案は 30／75／150 万。レベル制限は見ていない。\n');
}

// ---------------------------------------------------------------- 4) 出撃の収支（推定: 中身は実測、行動は仮定）
const LAYER = { 初心者: { boxes: [4, 9], live: 0.30, boss: 0.03, drop: 0.15, convoy: 0.02, kill: 0.5 }, 一般: { boxes: [8, 15], live: 0.45, boss: 0.1, drop: 0.5, convoy: 0.05, kill: 0.8 }, 中級: { boxes: [12, 20], live: 0.55, boss: 0.25, drop: 0.9, convoy: 0.1, kill: 1 }, 上級: { boxes: [15, 25], live: 0.70, boss: 0.45, drop: 1.3, convoy: 0.2, kill: 1.3 }, 最上級: { boxes: [20, 30], live: 0.75, boss: 0.6, drop: 1.8, convoy: 0.3, kill: 1.6 } };
const KILL = { normal: { drifter: 2, mercenary: 0.5, guard: 0.5 }, kimitsu: { drifter: 3, mercenary: 1, guard: 1 }, gokuhi: { drifter: 3, mercenary: 2, guard: 1.5 }, zetsumitsu: { drifter: 3, mercenary: 2.5, guard: 2 } }, SECURE = { normal: 4, kimitsu: 6, gokuhi: 9, zetsumitsu: 9 };
R.assume = { layer: LAYER, kills: KILL, secure: SECURE, note: '層の生還率と箱の数は指示書の初期仮定。ボス・補給・輸送車・撃破の数はこの測定での仮定。鍵の部屋は開けない' };
const pois = (x) => { const f = Math.floor(x); return f + (Math.random() < x - f ? 1 : 0); }, BOSSES = Object.entries(Bosses.BOSSES);
function raid(layer, tier, live) {
  const A = LAYER[layer], Q = POOL[tier], m = pick(MAPS), all = W[m].list, open = all.filter((l) => !l.room), ex = Math.round(all.length * EXTRA[tier]), S = []; let dia = 0;
  const n = A.boxes[0] + Math.floor(Math.random() * (A.boxes[1] - A.boxes[0] + 1)), used = new Set();
  for (let i = 0; i < n; i++) { let j, k = 0; do j = Math.floor(Math.random() * (open.length + ex)); while (used.has(j) && k++ < 20); used.add(j); let l = open[j]; if (!l) { const r = Math.random() * 7.5, t = r < 3 ? 'jacket' : r < 5 ? 'toolbox' : r < 6.5 ? 'medcase' : 'weaponbox'; l = { type: t, table: t }; } const k2 = tableOf(l, tier); S.push(['箱', pick(Q[k2])]); dia += exMix(k2.replace('+', ''), tier, m).diamond; }
  for (const [k, x] of Object.entries(KILL[tier])) for (let c = pois(x * A.kill); c > 0; c--) S.push(['敵', pick(Q['c:' + k])]);
  const up = BOSSES.filter(([, d]) => (d.map || 'outskirts') === m && Math.random() < d.chance).slice(0, m === 'outskirts' ? 2 : 1); for (const [id] of up) if (Math.random() < A.boss) { S.push(['ボス', pick(Q['b:' + id])]); for (let c = 0; c < 2; c++) S.push(['ボス', pick(Q['e:' + id])]); }
  if (Math.random() < (Bounty.BOUNTY_CHANCE[tier] || 0) * A.boss) S.push(['ボス', pick(Q.tag)], ['ボス', pick(Q['c:mercenary'])]);
  { const c = A.drop / 2.45, b = Math.random() < 0.5 ? 0 : 1; [1, 1, 0.45].forEach((w, i) => { if (Math.random() < w && Math.random() < c) { S.push(['空中補給', pick(Q[i === b ? 'airdrop*' : 'airdrop'])]); dia += exMix('airdrop', tier, m).diamond; } }); }
  if (m !== 'space' && Math.random() < A.convoy) { S.push(['輸送車', pick(Q.convoy)]); dia += exMix('convoy', tier, m, { normal: 0, kimitsu: 2, gokuhi: 4, zetsumitsu: 5 }[tier]).diamond; }
  const alive = Math.random() < live; for (let k = S.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [S[k], S[j]] = [S[j], S[k]]; } const seen = alive ? S : S.slice(0, Math.floor(Math.random() * (S.length + 1)));
  const cap = (KIT[tier].cells + 5 + 6) * 0.9, res = { alive, dia, found: {} };
  for (const [src, b] of seen) for (const x of b) if (isRed(x[4]) && x[3] !== 6) { const c = redClass(x[4]); res.found[src + ':' + c] = (res.found[src + ':' + c] || 0) + 1; }
  for (const [nm, j] of [['now', 0], ['plan', 1]]) { let keys = 0, cash = 0, v = 0, sc = 0, su = 0, usedC = 0; const I = []; for (const [, b] of seen) for (const x of b) if (x[3] === 6) continue; else if (x[3] === 1 || x[3] === 5) keys += x[j]; else if (x[3] === 2) cash += x[j]; else I.push(x);
    I.sort((a, b) => b[j] / b[2] - a[j] / a[2]); for (const x of I) if (usedC + x[2] <= cap) { usedC += x[2]; v += x[j]; } for (const x of [...I].sort((a, b) => b[j] - a[j])) if (x[3] !== 4 && su + x[2] <= SECURE[tier]) { su += x[2]; sc += x[j]; }
    const K = KIT[tier][nm]; res[nm] = alive ? { haul: keys + cash + v, keys, net: keys + cash + v - K.ins - K.use * 0.6 - K.repair } : { haul: keys + sc, keys, net: keys + sc - K.ins - K.gear * 0.6 - K.use }; }
  if (alive) { res.src = {}; for (const [k, b] of S) for (const x of b) if (x[3] !== 6) { const q = k + (x[3] === 1 || x[3] === 5 ? '（鍵）' : x[3] === 3 ? '（赤い戦利品）' : ''); res.src[q] = (res.src[q] || 0) + x[1]; } }
  return res;
}
{
  R.raids = {}; const M = Math.max(4000, N * 2), rows = [], rp = [], red = [], dia = [];
  const runAll = (key, layer, tier, live) => { reseed('raid:' + key); const a = Array.from({ length: M }, () => raid(layer, tier, live)), W1 = a.filter((x) => x.alive), D1 = a.filter((x) => !x.alive), f = {}; for (const x of a) for (const k in x.found) f[k] = (f[k] || 0) + x.found[k] * 100 / M; const S = (nm) => ({ win: Math.round(mean(W1.map((x) => x[nm].haul))), winMed: Math.round(quant(W1.map((x) => x[nm].haul), 0.5)), keyShare: +(mean(W1.map((x) => x[nm].keys)) / mean(W1.map((x) => x[nm].haul))).toFixed(3), dead: Math.round(mean(D1.map((x) => x[nm].haul))), deadNet: Math.round(mean(D1.map((x) => x[nm].net))), net: Math.round(mean(a.map((x) => x[nm].net))), netMed: Math.round(quant(a.map((x) => x[nm].net), 0.5)) }); const src = {}; for (const x of W1) for (const k in x.src) src[k] = (src[k] || 0) + x.src[k] / W1.length; return (R.raids[key] = { live, src, now: S('now'), plan: S('plan'), diamondPerRaid: mean(a.map((x) => 1 - Math.exp(-x.dia))), redFound: f }); };
  for (const layer of Object.keys(LAYER)) for (const tier of TIERS) { const r = runAll(`${layer}/${tier}`, layer, tier, LAYER[layer].live), q = r.now, p = r.plan; rows.push([layer, TN[tier], `${man(q.win, 0)}（${man(q.winMed, 0)}）`, `${Math.round(q.keyShare * 100)}%`, man(q.dead, 0), man(q.deadNet, 0), `${man(q.net, 0)}（${man(q.netMed, 0)}）`]); rp.push([layer, TN[tier], `${man(p.win)}（${man(p.winMed)}）`, `${Math.round(p.keyShare * 100)}%`, man(p.dead), man(p.deadNet), `${man(p.net)}（${man(p.netMed)}）`]); }
  for (const live of [0.45, 0.5]) for (const tier of TIERS) runAll(`一般@${live * 100}/${tier}`, '一般', tier, live);
  const H = ['層', '難度', '脱出時の持ち帰り 平均（中央値）', 'うち鍵', '死亡時に残る', '死亡した出撃の純益', '1出撃の純益 平均（中央値）'];
  say('1出撃の収支 今（万₵、ダイヤを除く・推定）', table(H, rows)); say('1出撃の収支 値段・参加装備だけを価格表の案にした場合（万₵、ダイヤを除く・推定）', table(H, rp) + '\n出る物・確率・鍵の出方は今のまま。供給や鍵を直す前の、当たりを付けるための数。\n');
  const TG = { normal: 330000, kimitsu: 550000, gokuhi: 1250000, zetsumitsu: 2500000 };
  say('生還率 45%・50% の共通試験（一般の層の箱の数、万₵、推定）', table(['難度', '生還率', '脱出時 今 平均（中央値）', '純益 今', '脱出時 案 平均（中央値）', '売上目標', '純益 案'], TIERS.flatMap((t) => [45, 50].map((l) => { const r = R.raids[`一般@${l}/${t}`]; return [TN[t], l + '%', `${man(r.now.win, 0)}（${man(r.now.winMed, 0)}）`, man(r.now.net, 0), `${man(r.plan.win)}（${man(r.plan.winMed)}）`, man(TG[t], 0), man(r.plan.net)]; }))));
  { const ks = ['箱', '箱（赤い戦利品）', '箱（鍵）', '敵', '敵（鍵）', 'ボス', 'ボス（赤い戦利品）', '空中補給', '空中補給（赤い戦利品）', '輸送車', '輸送車（赤い戦利品）']; say('脱出した出撃で手に入る物の出どころ（一般の層、案の売値、万₵、容量で捨てる前・推定）', table(['難度', ...ks, '合計'], TIERS.map((t) => { const q = R.raids[`一般/${t}`].src; return [TN[t], ...ks.map((k) => man(q[k] || 0)), man(Object.values(q).reduce((a, b) => a + b, 0))]; }))); }
  for (const layer of Object.keys(LAYER)) dia.push([layer, ...TIERS.map((t) => { const p = R.raids[`${layer}/${t}`].diamondPerRaid; return `${(p * 100).toFixed(3)}%（${Math.round(1 / p).toLocaleString('ja-JP')}）`; })]);
  say('今のダイヤ：1出撃で開けた箱に1個以上入っている確率（平均で何出撃に1回か・推定）', table(['層', ...TIERS.map((t) => TN[t])], dia) + '\n箱の中身は計算で出した確率、開ける箱の数は仮定。死ぬ前に見つけるかどうかは見ていないので、実際はこれより少し遠い。\n');
  for (const layer of ['一般', '上級']) for (const t of TIERS) { const f = R.raids[`${layer}/${t}`].redFound, s = (c) => ['箱', '空中補給', '輸送車', '敵', 'ボス'].map((k) => (f[`${k}:${c}`] || 0).toFixed(1)).join('／'); red.push([layer, TN[t], s('gun'), s('part'), s('loot')]); }
  say('100出撃で見つける赤の数（箱／空中補給／輸送車／敵／ボス・推定）', table(['層', '難度', '赤い銃', '赤い専用部品', '赤い戦利品'], red));
}

// ---------------------------------------------------------------- 5) 鍵
{
  const cost = { normal: 1, kimitsu: 2, gokuhi: 4, zetsumitsu: 6 }, rows = [], rp = []; R.keys = []; const diaV = 0;
  for (const m of MAPS) for (const r of W[m].rooms) { const d = ITEMS[r.key], l = W[m].list.filter((x) => x.room === r.id), c = CSV.get(r.key), buy = T.bestOffer(r.key, P1).unit, nu = +(/→(\d+)回/.exec(c.note)?.[1] || d.uses), row = { map: m, room: r.name, key: r.key, name: d.name, uses: d.uses, usesPlan: nu, buy, sell: Math.round(sellNow(newItem(r.key))), buyPlan: c.buy, sellPlan: c.sell, boxes: l.length };
    for (const t of TIERS) { const s = (j) => l.reduce((a, x) => a + ev(t, tableOf(x, t), j, noDia), 0); row[t] = { now: Math.round(s(0)), plan: Math.round(s(1)), opensNow: Math.ceil(d.uses / cost[t]), opensPlan: Math.ceil(nu / cost[t]) }; row[t].payNow = buy / row[t].now; row[t].payPlan = c.buy / row[t].plan; }
    R.keys.push(row); }
  R.keys.sort((a, b) => a.buy - b.buy); for (const k of R.keys) { rows.push([MN[k.map], k.name, man(k.buy), man(k.sell), k.uses, ...TIERS.map((t) => `${man(k[t].now, 0)}・${k[t].payNow.toFixed(1)}／${k[t].opensNow}回`)]); rp.push([k.name, man(k.buyPlan), man(k.sellPlan), k.usesPlan, ...TIERS.map((t) => `${man(k[t].plan)}・${k[t].payPlan.toFixed(1)}／${k[t].opensPlan}回（${Math.round(k[t].payPlan / k[t].opensPlan * 100)}%）`)]); }
  say('鍵の収支 今（万₵、ダイヤを除く）', table(['マップ', '鍵', '買値', '売値', '回数', ...TIERS.map((t) => TN[t] + '（部屋の中身・元が取れる回数／開けられる回数）')], rows));
  say('鍵の収支 値段と回数を案にした場合（万₵、ダイヤを除く・推定）', table(['鍵', '買値', '売値', '回数', ...TIERS.map((t) => TN[t] + '（中身・元が取れる回数／開けられる回数）')], rp) + '\n部屋の中身の全額で割った値。「通常ルートとの差額」と生還率を引くと、元が取れるまではもっと長い。\n');
}

// ---------------------------------------------------------------- 6) 討伐戦
{
  const rows = []; R.bossRaid = {}; for (const t of TIERS) for (const m of MAPS) { const c = POOL[t].case.filter((x) => x.map === m), v = (j, f = noDia) => mean(c.map((x) => x.items.reduce((s, i) => s + (f(i) ? i[j] : 0), 0))), fee = BR.brFee(m, t); R.bossRaid[`${t}/${m}`] = { fee, cash: Math.round(v(0, (x) => x[3] === 2)), now: Math.round(v(0)), plan: Math.round(v(1)) }; }
  for (const t of TIERS) { const A = (k) => mean(MAPS.map((m) => R.bossRaid[`${t}/${m}`][k])); rows.push([TN[t], `${man(R.bossRaid[t + '/outskirts'].fee)}〜${man(R.bossRaid[t + '/space'].fee)}`, man(A('cash'), 0), man(A('now'), 0), man(A('plan') - A('cash'), 0)]); }
  say('討伐戦の報酬ケース（6マップの平均、万₵、ダイヤを除く）', table(['難度', '参加費 今', 'ケースの現金', 'ケースの中身 今の売値', '現金を除く中身を案売値で見ると'], rows));
}

// ---------------------------------------------------------------- 7) 新規の資産・転売・作業台・資金端末
{
  reseed('starter'); const s = L.Profile.starter(), items = [...Object.values(s.equip).filter(Boolean), ...s.pockets.items, ...s.secure.items, ...s.stash.items], deep = (it) => [it, ...(it.grid ? it.grid.items.flatMap(deep) : [])], all = items.flatMap(deep);
  R.starter = { money: s.money, netWorth: SB.netWorth(s), sellNow: Math.round(all.reduce((a, it) => a + sellNow(it), 0)), sellPlan: Math.round(all.reduce((a, it) => a + sellPlan(it), 0)), entryNow: s.entryValue(), entryPlan: Object.values(s.equip).filter(Boolean).reduce((a, it) => a + refPlan(it.id), 0) };
  say('新しく始めた時の資産（₵）', table(['項目', '今'], [['現金', yen(R.starter.money)], ['総資産（ゲームの netWorth）', yen(R.starter.netWorth)], ['持ち物を全部売った額 今', yen(R.starter.sellNow)], ['同じ持ち物を案売値で', yen(R.starter.sellPlan)], ['参加判定額 今', yen(R.starter.entryNow)], ['参加判定額 案', yen(R.starter.entryPlan)]]));
  R.arbitrage = []; for (const [id, c] of CSV) if (c.buy && c.sell) { const mk = ITEMS[id].type === 'loot' ? 0.1 : 0, worst = c.sell * (1 + mk) / (c.buy * (1 - mk) * 0.9); if (worst >= 0.9) R.arbitrage.push([id, +worst.toFixed(3)]); } R.arbitrageMax = Math.max(...[...CSV.values()].filter((c) => c.buy && c.sell).map((c) => c.sell * (ITEMS[c.id].type === 'loot' ? 1.1 / 0.9 : 1) / (c.buy * 0.9)));
  const fac = Base.RECIPES.map((r) => ({ id: r.id, out: `${ITEMS[r.out[0]].name}×${r.out[1]}`, buy: r.items.reduce((a, [i, n]) => a + refPlan(i) * n, 0) * 0.9 * 0.9, raw: r.items.reduce((a, [i, n]) => a + (CSV.get(i).sell || 0) * n, 0), sell: (CSV.get(r.out[0]).sell || 0) * r.out[1], shop: refPlan(r.out[0]) * r.out[1] })); R.craft = fac;
  const fb = BF.FORGE.filter((f) => f.item).map((f) => [ITEMS[f.item].name, yen(f.need.reduce((a, [i, n]) => a + (CSV.get(i)?.sell || 0) * n, 0)), yen(CSV.get(f.item).sell)]);
  say('案の値段での抜け道の確認', `- 店で買ってすぐ売る: 一番割の良い品でも、買値（信頼度4の1割引き・相場−10%）の ${Math.round(R.arbitrageMax * 100)}% にしかならない。9割を超える品は ${R.arbitrage.length} 件。\n- 作業台: 材料を一番安く買って作った物を売ると黒字になるのは ${fac.filter((f) => f.sell > f.buy).length} 件${fac.filter((f) => f.sell > f.buy).length ? '（' + fac.filter((f) => f.sell > f.buy).map((f) => `${f.out} ＋${yen(f.sell - f.buy)}`).join('、') + '）' : ''}。\n- 作業台で作るほうが店より高くつくのは ${fac.filter((f) => f.raw > f.shop).length} 件（材料を売った額と、出来上がりの店頭価格の比べ）：${fac.filter((f) => f.raw > f.shop).map((f) => f.out).join('、')}。\n- 工房の銃（素材を売った額 → 出来た銃の売値）：${fb.map((x) => `${x[0]} ${x[1]} → ${x[2]}`).join('、')}。\n`);
  const fund = [1, 2, 3, 4, 5].map((lv) => { const p = prof(1); Base.ensureBase(p); p.base.lv.gen = lv; const f = Base.fundSpec(p, lv); return [lv, yen(f.rate), yen(f.cap), (f.cap / f.rate).toFixed(0), yen(f.rate * 1440)]; }); R.fund = fund;
  say('資金端末（発電機も同じレベルの時）', table(['レベル', '毎分', '貯まる上限', '満杯までの分', '受け取り続けた時の日収'], fund));
}
fs.writeFileSync(DATA + '/baseline.json', JSON.stringify(R, (k, v) => (typeof v === 'number' && !Number.isInteger(v) ? +v.toPrecision(6) : v), 1));
fs.writeFileSync(DATA + '/baseline-tables.md', `# 基準値の表（自動）\n\n\`node tools/economy/baseline.mjs\` が書いたもの。種 ${L.SEED}、箱1種につき ${N} 回。\n\n${MD.join('\n')}`);
log('ok', MD.length); process.exit(0);
