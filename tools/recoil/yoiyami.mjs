// MASTER CUSTOM 薄月(宵闇の専用銃身)の性能検証。ゲームの wstats / falloffMul / resolveHit / Health をそのまま使う。
// node tools/recoil/yoiyami.mjs [出力する .md]
import fs from 'node:fs';
import { ITEMS, mods } from './rig.mjs';
const src = (f) => import(new URL(`../../src/${f}`, import.meta.url));
const MC = await src('master-custom.js'), { MASTER_PARTS } = await src('master-parts.js');
const { falloffMul } = await src('weapon-stats.js');
const { resolveHit, foeHealth, armorLv } = await src('combat.js');
Object.assign(ITEMS, MASTER_PARTS);
MC.setMasterLiveForTest(true);   // 公開後の状態で測る
Math.random = () => 0;           // ヘルメットは必ず当たる側にそろえる

const DIST = [10, 30, 60, 100];
const full = (id) => ({ id, uid: 1, mods: Object.fromEntries(Object.entries(MC.MASTER[id].need).map(([s, p]) => [s, { id: p }])) });
const bare = (id) => ({ id, uid: 1, mods: {} });
/** 通常パーツの最良: 銃身は威力→射程が最大、ほかの部位は反動が最小（照準器は付けない） */
function best(id) {
  const m = {};
  for (const slot of mods.MOD_SLOTS) {
    if (slot === 'sight') continue;
    const C = Object.entries(ITEMS).filter(([k, p]) => p.type === 'mod' && p.slot === slot && !mods.isSignature(p) && mods.modFits(id, k));
    const rc = (p) => (p.recoil || 1) * ((p.recoilV || 1) * 0.6 + (p.recoilH || 1) * 0.4);
    C.sort(slot === 'barrel' ? (a, b) => (b[1].dmgMul || 1) - (a[1].dmgMul || 1) || (b[1].rangeMul || 1) - (a[1].rangeMul || 1) : (a, b) => rc(a[1]) - rc(b[1]) || (a[1].ergo || 0) - (b[1].ergo || 0));
    if (C[0] && (slot === 'barrel' || rc(C[0][1]) < 1)) m[slot] = { id: C[0][0] };
  }
  return { id, uid: 1, mods: m };
}
const ammoOf = (id) => Object.keys(ITEMS).filter((k) => ITEMS[k].type === 'ammo' && ITEMS[k].caliber === ITEMS[id].caliber);
/** 倒すまでの発数（散弾は1発の全粒が当たる前提）。armor / helmet は品ID か null */
function shots(s, ammo, part, armor, helmet, dist) {
  const h = foeHealth(1), gear = (id) => (id ? { id, dur: ITEMS[id].maxDur } : null), A = gear(armor), H = gear(helmet);
  for (let n = 1; n <= 300; n++) {
    for (let i = 0; i < (ITEMS[ammo].pellets || 1); i++) h.damage(part, resolveHit(ammo, part, A, H, falloffMul(s, dist), s.pierce).dmg);
    if (h.dead) return n;
  }
  return Infinity;
}
/** 最も少ない発数になる弾 */
const least = (w, part, a, hm, d) => Math.min(...ammoOf(w.id).map((k) => shots(mods.wstats(w), k, part, a, hm, d)));

const table = (head, rows) => `| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n${rows.map((r) => `| ${r.join(' | ')} |`).join('\n')}\n`;
const gearOf = (type) => Object.keys(ITEMS).filter((k) => ITEMS[k].type === type && ITEMS[k].armorClass !== 0 && !ITEMS[k].retired).sort((a, b) => armorLv(a) - armorLv(b) || ITEMS[a].maxDur - ITEMS[b].maxDur);
const ID = 'w_yoiyami', BUILDS = [['改造なし', bare(ID)], ['通常最良', best(ID)], ['MASTER', full(ID)]];
let out = `# MASTER CUSTOM 薄月（宵闇）性能検証\n\n生成: tools/recoil/yoiyami.mjs（ゲーム本体の計算関数を使用）。MASTER CUSTOM は未公開（MASTER_LIVE=false）。\n`
  + `条件: 全弾が同じ部位に命中、敵は標準の体力（胸 ${foeHealth(1).parts.thorax.max} / 頭 ${foeHealth(1).parts.head.max}）、防具は新品、ヘルメットの覆いは必ず当たる側。腕・脚・ボスは対象外。\n`;

// 性能一覧
const ord = best(ID);
out += `\n## 1. 性能の比較\n\n通常最良の部品: ${Object.values(ord.mods).map((m) => ITEMS[m.id].short).join('、')}\n\n`;
const st = BUILDS.map(([, w]) => mods.wstats(w));
const row = (k, f) => [k, ...st.map(f)];
out += table(['項目', ...BUILDS.map((b) => b[0])], [
  row('威力倍率', (s) => s.dmgMul.toFixed(3)), row('射程(減衰開始 m)', (s) => s.falloff.toFixed(1)), row('弾速 m/s', (s) => Math.round(s.vel)), row('同Lv防具の貫通', (s) => `${Math.round(s.pierce * 100)}%`),
  row('縦反動(素=100%)', (s) => `${Math.round(s.recoilV / ITEMS[ID].recoil * 100)}%`), row('横反動(素=100%)', (s) => `${Math.round(s.recoilH / ITEMS[ID].recoil * 100)}%`),
  row('連射 rpm', (s) => s.rpm), row('装弾数', (s) => s.mag), row('装填 秒', (s) => (s.reloadTime * s.reloadMul).toFixed(2)),
  ...DIST.map((d) => row(`1発の威力 ${d}m (7N21)`, (s) => (ITEMS.a_9g.dmg * falloffMul(s, d)).toFixed(1))),
]);

// 銃身だけの比較
out += `\n### 銃身だけの比較（素の状態に銃身1点）\n\n` + table(['銃身', '威力倍率', '射程 m', '弾速 m/s', '貫通', ...DIST.map((d) => `威力倍率 ${d}m込`)],
  [null, 'br_oboro_s', 'br_oboro_l', 'br_yoiyami_x'].map((b) => { const s = mods.wstats({ id: ID, uid: 1, mods: b ? { barrel: { id: b } } : {} });
    return [b ? ITEMS[b].short : '標準', s.dmgMul.toFixed(3), s.falloff.toFixed(1), Math.round(s.vel), `${Math.round(s.pierce * 100)}%`, ...DIST.map((d) => falloffMul(s, d).toFixed(3))]; }));

// 必要命中弾数
const hits = (title, type, part, ammo) => `\n### ${title}\n\n` + table(['防具(Lv/耐久)', ...DIST.map((d) => `${d}m`)], [null, ...gearOf(type)].map((g) => [
  g ? `${ITEMS[g].short} (${armorLv(g)}/${ITEMS[g].maxDur})` : 'なし',
  ...DIST.map((d) => BUILDS.map(([, w]) => { const a = type === 'armor' ? g : null, h = type === 'helmet' ? g : null; return ammo ? shots(mods.wstats(w), ammo, part, a, h, d) : least(w, part, a, h, d); }).join(' / '))]));
out += `\n## 2. 必要命中弾数（各欄: 改造なし / 通常最良 / MASTER）\n`
  + `\n弾は欄ごとに 9x19 の中で最少になるもの。\n` + hits('胴（胸部）', 'armor', 'thorax') + hits('頭部', 'helmet', 'head')
  + `\n弾を 7N21（9mm 最高貫通）に固定した場合。\n` + hits('胴（胸部）7N21', 'armor', 'thorax', 'a_9g') + hits('頭部 7N21', 'helmet', 'head', 'a_9g');

// 他の完成銃と金の SMG
const REP = [['body', null], ['body', 'ar_plate'], ['body', 'ar_heavy'], ['body', 'ar_fortress'], ['body', 'ar_crimson'], ['head', 'hm_heavy'], ['head', 'hm_crimson']]
  .map(([p, g]) => [`${p === 'body' ? '胴' : '頭'} ${g ? `Lv${armorLv(g)} ${ITEMS[g].short}` : 'なし'}`, p === 'body' ? 'thorax' : 'head', p === 'body' ? g : null, p === 'head' ? g : null]);
const guns = [...Object.keys(MC.MASTER).map((id) => [ITEMS[id].short, full(id)]), ['参考: 金SMG MPX 通常最良', best('w_mpx')], ['参考: 宵闇 通常最良', best(ID)]];
out += `\n## 3. MASTER CUSTOM 完成銃どうしの比較\n\n各欄: 命中弾数 (撃破までの秒)。弾は銃ごとに最少になるもの。散弾銃は1発の全粒が命中した前提で、近距離以外は実際より有利に出る。\n`;
for (const d of DIST) out += `\n### ${d}m\n\n` + table(['銃', '威力倍率', '貫通', ...REP.map((r) => r[0])], guns.map(([n, w]) => { const s = mods.wstats(w);
  return [n, s.dmgMul.toFixed(2), `${Math.round(s.pierce * 100)}%`, ...REP.map(([, part, a, h]) => { const c = least(w, part, a, h, d); return `${c} (${((c - 1) * (s.cycle || 60 / s.rpm)).toFixed(2)})`; })]; }));

// 代案: 通常最良より少ない弾数・多い弾数になった欄の数（胴=全アーマー、頭=全ヘルメット、各4距離、弾は最少）
const cells = [...[null, ...gearOf('armor')].map((g) => ['thorax', g, null]), ...[null, ...gearOf('helmet')].map((g) => ['head', null, g])].flatMap((c) => DIST.map((d) => [...c, d]));
const base = cells.map(([p, a, h, d]) => least(best(ID), p, a, h, d));
const P = MASTER_PARTS.br_yoiyami_x, now = { ...P };
const ALT = [['候補値（今の実装）', {}], ['参考: 威力0・貫通+15%', { pierce: 0.15 }], ['代案A: 威力+6%（普通の延長バレルと同じ）', { dmgMul: 1.06 }], ['代案B: 威力+3%', { dmgMul: 1.03 }], ['参考: 不採用の威力+7%', { dmgMul: 1.07 }]];
out += `\n## 4. 候補値と代案（MASTER 完成と、宵闇の通常最良の比較。全 ${cells.length} 欄）\n\n代案は計算しただけで実装していない。\n\n` + table(['案', '少ない弾数で倒せる欄', '同じ', '多くかかる欄'], ALT.map(([n, o]) => {
  Object.assign(P, o);
  const v = cells.map(([p, a, h, d]) => least(full(ID), p, a, h, d));
  delete P.dmgMul; Object.assign(P, now);
  return [n, v.filter((x, i) => x < base[i]).length, v.filter((x, i) => x === base[i]).length, v.filter((x, i) => x > base[i]).length];
}));
out += `
## 5. 判断

- 候補値は強すぎない。MASTER 完成の宵闇は、完成銃6丁の中で装甲と頭への弾数が最も多い側（9x19 の上限が Lv5 のため）。金の MPX は上回る。
- 通常最良（延長バレル +6%）と比べた弾数は、少ない 4 欄（Lv5 の胴・100m）、多い 3 欄（紅蓮鎧 10 / 30 / 100m）、残りは同じ。威力だけを見るとやや弱い。
- 貫通は同じLvの防具にだけ効くので、9mm では Lv6 に影響しない。貫通を +15% にしても弾数は変わらない。
- 差が出るのは反動 10%（通常最良は縦 36% / 横 57%）、装弾数 60、装填 1.43 秒。
- 候補値のままを勧める。「普通の最良より弾数が増える欄を無くす」なら代案A（威力+6%）。ユーザー確認が要る。
`;
process.stdout.write(out);
if (process.argv[2]) fs.writeFileSync(process.argv[2], out);
