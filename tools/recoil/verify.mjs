// 全武器の検証(GUN-10)とバランス検証(GUN-16): 数値はゲームのコードをそのまま読んで出す。
//   node tools/recoil/verify.mjs <出力先>   (MASTER CUSTOM 完成時は別プロセスで MASTER_LIVE を読み込み時だけ true にする。ファイルは変えない)
import { registerHooks } from 'node:module';
import { spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MASTER_RUN = process.env.GZ_MASTER === '1';
if (MASTER_RUN) registerHooks({ load(u, c, n) {
  if (u.endsWith('/src/master-flag.js')) return { format: 'module', shortCircuit: true, source: 'export const MASTER_LIVE = true; export const heldModel = () => false;' };
  return n(u, c);
} });
const { ITEMS, mods, guns, run, DEG } = await import('./rig.mjs');
const load = (f) => import(new URL(`../../src/${f}`, import.meta.url));
const { resolveHit, foeHealth, armorLv, ammoLv } = await load('combat.js');
const { falloffMul } = await load('weapon-stats.js');
const { MASTER } = await load('master-custom.js');
const { MASTER_FORGE } = await load('master-parts.js');
const { partRecoil } = await load('recoil-data.js');
const { shopPrice } = await load('economy.js');
const { newItem } = await load('inventory.js');
const ins = await load('insurance.js');
const { CRAFT_BASIS, masterBasis } = await load('master-loot.js');
const { rarityOf } = await load('rarity.js');

const SLOTS = mods.MOD_SLOTS.filter((s) => s !== 'sight');
const parts = Object.keys(ITEMS).filter((k) => ITEMS[k].type === 'mod' && !ITEMS[k].retired);
// 非売品: 討伐工房の専用パーツは製作費(素材は別)、ボス銃など他の非売品は保険基準の CRAFT_BASIS
const paid = (id) => shopPrice(id) ?? MASTER_FORGE.find((f) => f.part === id)?.cost ?? CRAFT_BASIS;
const score = (id) => { const [v, h] = partRecoil(id, ITEMS[id]); return v * h; };
const fits = (g, id) => mods.modFits(g, id);

// ---- 構成 ----
const pick = (g, sig) => {
  const m = {};
  for (const slot of SLOTS) {
    let c = parts.filter((id) => ITEMS[id].slot === slot && fits(g, id) && (sig || !mods.isSignature(ITEMS[id])));
    if (sig) { const s = c.filter((id) => mods.isSignature(ITEMS[id])); if (s.length) { m[slot] = s[0]; continue; } }
    if (slot === 'mag') c = c.filter((id) => ITEMS[id].magAdd).sort((a, b) => ITEMS[b].magAdd - ITEMS[a].magAdd || paid(a) - paid(b));
    else c = c.filter((id) => score(id) < 1).sort((a, b) => score(a) - score(b) || paid(a) - paid(b));
    if (c[0]) m[slot] = c[0];
  }
  return m;
};
const kitsOf = (g) => {
  if (MASTER_RUN) return MASTER[g] ? { MASTER: Object.fromEntries(Object.entries(MASTER[g].need)) } : {};
  const k = { '改造なし': {}, '通常フル': pick(g, false) };
  if (parts.some((id) => mods.isSignature(ITEMS[id]) && ITEMS[id].only.includes(g))) k['専用一式(現行)'] = pick(g, true);
  return k;
};
const inst = (g, kit) => ({ id: g, mods: Object.fromEntries(Object.entries(kit).map(([s, id]) => [s, { id }])) });

const armors = [null, ...Object.keys(ITEMS).filter((k) => ITEMS[k].type === 'armor' && !ITEMS[k].retired)].sort((a, b) => (a ? armorLv(a) : 0) - (b ? armorLv(b) : 0) || (a ? ITEMS[a].maxDur - ITEMS[b].maxDur : 0));
const helmets = [null, ...Object.keys(ITEMS).filter((k) => ITEMS[k].type === 'helmet' && !ITEMS[k].retired)].sort((a, b) => (a ? armorLv(a) : 0) - (b ? armorLv(b) : 0) || (a ? ITEMS[a].maxDur - ITEMS[b].maxDur : 0));

/** 敵(傭兵と同じ hp 倍率1)の胸/頭に全弾命中し続けた時の発数。本物の resolveHit と Health。乱数は 0 固定（ヘルメットは必ず覆う）。倒せない時 null */
function shotsToKill(ammo, part, gearId, mul, pierce, pellets) {
  const rnd = Math.random; Math.random = () => 0;
  try {
    const H = foeHealth(1), gear = gearId ? { id: gearId, dur: ITEMS[gearId].maxDur } : null;
    for (let n = 1; n <= 300; n++) {
      for (let p = 0; p < pellets; p++) H.damage(part, resolveHit(ammo, part, part === 'head' ? null : gear, part === 'head' ? gear : null, mul, pierce).dmg);
      if (H.dead) return n;
    }
    return null;
  } finally { Math.random = rnd; }
}

const out = { guns: [], ttk: [], cost: [], parts: [] };
for (const g of guns) {
  const def = ITEMS[g];
  const ammos = Object.keys(ITEMS).filter((k) => ITEMS[k].type === 'ammo' && ITEMS[k].caliber === def.caliber && !ITEMS[k].retired);
  for (const [kit, set] of Object.entries(kitsOf(g))) {
    const it = inst(g, set), s = mods.wstats(it);
    const mode = s.modes.includes('auto') ? 'auto' : s.modes[0];
    const shots = 10;
    const r = run({ id: g, mods: it.mods, shots, mode, loaded: 999 });
    const t = r.log.map((x) => x.t), meas = (t.at(-1) - t[0]) / (t.length - 1);
    // TTK の間隔は理論値（単発は入力がフレーム単位のため実測は少し遅い）。ポンプは 0.6 秒、ボルトは cycle より速くならない
    const dt = Math.max(60 / s.rpm, def.modes.includes('bolt') ? s.cycle || 1 : def.modes.includes('pump') ? 0.6 : 0);
    const climb = r.log.reduce((a, x) => a + x.p, 0) * DEG, drift = Math.max(...r.log.reduce((a, x) => { a.push((a.at(-1) || 0) + x.y); return a; }, []).map(Math.abs)) * DEG;
    out.guns.push({ id: g, 名前: def.name, 色: rarityOf(g), 構成: kit, 弾倉: s.mag, 表示rpm: s.rpm, 理論rpm: Math.round(60 / dt), '実測rpm(60FPS)': Math.round(60 / meas), 操作: mode, 反動基準値: def.recoil, 縦反動: +s.recoilV.toFixed(3), 横反動: +s.recoilH.toFixed(3),
      '10発の縦の合計(度)': +climb.toFixed(2), '10発の横の最大(度)': +drift.toFixed(2), '10発撃つ間の視点の最高点(度)': +(r.peak * DEG).toFixed(2), 威力倍率: +s.dmgMul.toFixed(3), '射程(m)': Math.round(s.falloff), '初速(m/s)': Math.round(s.vel), '同Lv貫通加算': +s.pierce.toFixed(2), 部品: Object.values(set).join(' ') });
    for (const a of ammos) {
      const A = ITEMS[a], pel = A.pellets || 1;
      const row = (part, gid, dist) => {
        const n = shotsToKill(a, part, gid, falloffMul(s, dist), s.pierce, pel);
        out.ttk.push({ id: g, 名前: def.short, 構成: kit, 弾: A.short, 弾Lv: ammoLv(a), 部位: part === 'head' ? '頭' : '胸', 防具: gid ? ITEMS[gid].short : 'なし', 防具Lv: gid ? armorLv(gid) : 0, 耐久: gid ? ITEMS[gid].maxDur : 0, '距離(m)': dist,
          必要命中弾数: n ?? '300超', 'TTK(ms)': n ? Math.round((n - 1) * dt * 1000) : '', 弾代: n ? n * (shopPrice(a) ?? 0) : '', 弾倉内: n ? (n <= s.mag ? 'はい' : 'いいえ') : '' });
      };
      for (const dist of [10, 100]) { for (const ar of armors) row('thorax', ar, dist); for (const h of helmets) row('head', h, dist); }
    }
    // ---- 費用と期待損失 ----
    const wp = newItem(g); wp.mods = Object.fromEntries(Object.entries(set).map(([sl, id]) => [sl, newItem(id)]));
    const gun = paid(g), pc = Object.values(set).reduce((x, id) => x + paid(id), 0);
    const fee = ins.insFee({}, wp), T = ins.insTermsFor({}, wp);
    const basis = kit === 'MASTER' ? masterBasis(wp) : ins.insuredValue(wp);
    const carry = s.mag * 4;
    for (const a of ammos) {
      const ap = shopPrice(a); if (ap == null) continue;
      const G = gun + pc, Am = ap * carry;
      for (const c of [T.chance, 0.5]) for (const p of [0.2, 0.4, 0.6]) {
        out.cost.push({ id: g, 名前: def.short, 構成: kit, 弾: ITEMS[a].short, 銃の代金: gun, 改造の代金: pc, 非売品を含む: shopPrice(g) == null || Object.values(set).some((id) => shopPrice(id) == null) ? 'はい' : '', 弾単価: ap, 携行弾: carry, 弾代: Am,
          保険の基準額: basis, 保険料: fee, 返還率: c, 返還までの出撃数: T.delay, 死亡率: p, '期待損失(保険なし)': Math.round(p * (G + Am)), '期待損失(保険あり)': Math.round(p * (G * (1 - c) + Am) + fee), 保険が得になる死亡率: +(fee / (c * G)).toFixed(3) });
      }
    }
  }
}
if (!MASTER_RUN) for (const id of parts) { const m = ITEMS[id], v = partRecoil(id, m); out.parts.push({ id, 名前: m.name, 部位: m.slot, 専用: mods.isSignature(m) ? 'はい' : '', 店頭価格: shopPrice(id) ?? '非売', 縦倍率: +v[0].toFixed(3), 横倍率: +v[1].toFixed(3), 付く銃: guns.filter((g) => fits(g, id)).length }); }

if (MASTER_RUN) { process.stdout.write(JSON.stringify(out), () => process.exit(0)); }
else {
  const dir = process.argv[2]; mkdirSync(dir, { recursive: true });
  const m = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, GZ_MASTER: '1' }, maxBuffer: 1 << 28 });
  if (m.status) throw new Error(String(m.stderr));
  const M = JSON.parse(m.stdout);
  for (const k of ['guns', 'ttk', 'cost']) out[k].push(...M[k]);
  const csv = (rows) => '\ufeff' + [Object.keys(rows[0]).join(','), ...rows.map((r) => Object.values(r).map((v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(','))].join('\n') + '\n';
  for (const [k, f] of [['guns', '武器一覧.csv'], ['ttk', 'TTK_防具別.csv'], ['cost', '費用と期待損失.csv'], ['parts', '改造部品.csv']]) writeFileSync(join(dir, f), csv(out[k]));
  writeFileSync(process.env.GZ_JSON || join(dir, '.data.json'), JSON.stringify(out));
  console.log(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length])));
  process.exit(0);
}
