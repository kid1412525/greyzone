// お金の使い道（ECO-018）の案と試算。docs/development/economy-sinks.md を丸ごと作り直す。src は読むだけ。
// 使い方: node tools/economy/sim.mjs --sinks   （ECON_P=人数、既定 300。抽選は sim.mjs の raid() を使う）
import fs from 'node:fs';
import * as L from './lib.mjs';
const { load, reseed, quant, man, table, ROOT, log } = L;

export async function run({ raid, LAYER, KIT, TIERS }) {
  const PR = await load('prestige.js'), SK = await load('sinks.js'), SO = await load('special-op.js'), SQ_PRICE = 100 * 10000, B = await load('base.js'), D = await load('hideout-decor.js'), S = await load('skins.js'), JP = await load('jackpot.js');
  const sum = (a) => a.reduce((x, y) => x + y, 0), oku = (v) => `${(v / 1e8).toFixed(1)}億`, W = 1e4;

  // 値段はゲームの定数と同じ物を読む（未実装の案はここに数えない）
  const SK2 = SK, { ECON_TABLE } = await load('econ-table.js'), BF = await load('boss-forge.js');
  const facil = B.FACILITIES.flatMap((f) => f.levels.map((l) => l.money || 0)).filter(Boolean);
  const decor = D.DECOR.map((d) => d.price).filter(Boolean);
  const skins = Object.entries(S.SKINS).filter(([id, s]) => s.price > 0 && !s.unlock && !s.ach && !id.startsWith('lim_')).map(([, s]) => s.price);
  const prest = [PR.PRESTIGE, PR.LIMITED, PR.OUTFITS, PR.HALL].flatMap((l) => l.map((x) => x.price));
  const parts = ['md_m7_supp', 'md_m7_stock', 'md_m7_grip', 'md_m7_pg', 'md_mrad_supp', 'md_mrad_stock', 'md_mrad_grip', 'md_mrad_pg', 'md_kb_supp', 'md_kb_stock', 'md_kb_tac'].map((id) => ECON_TABLE[id][1]);
  const forge = BF.FORGE.map((r) => r.cost || 0).filter(Boolean);
  const EXIST = [['拠点施設の建設（素材も必要）', facil, false], ['拠点の飾り', decor, true], ['武器・近接スキン', skins, true], ['名品・限定塗装・衣装色・展示室内装', prest, true], ['赤武器の専用パーツ（今回値上げ）', parts, false], ['討伐工房の製作費（蜂群）', forge, false]];
  const ONE = EXIST.flatMap(([, p, cos]) => p.map((price) => ({ price, cos }))).sort((a, b) => a.price - b.price);
  const FUNC = ONE.filter((x) => !x.cos), HALF = ONE.filter((x) => x.cos).filter((_, i) => i % 2 === 0).concat(FUNC).sort((a, b) => a.price - b.price);

  // ---- 繰り返し
  const ESCORT = SQ_PRICE, HUNT = SK2.HUNT_FEE, OLD_HUNT = { normal: 100 * W, kimitsu: 200 * W, gokuhi: 400 * W, zetsumitsu: 800 * W }, OPS = SO.SPECIAL_OPS.map((o) => o.fee);
  const AUCTION = PR.WEEKLY_PRICES, WEEK = 35, DONATE = PR.DONATE_UNIT;
  // 偵察情報で増える持ち帰り（docs/economy/intel.md の現行方式の実測。回収率=増える収入÷料金、生還率55%の値を層の生還率で比例）
  const INTEL_BACK = { normal: 1.78, kimitsu: 1.52, gokuhi: 1.42, zetsumitsu: 1.29 };

  const MIN_Z = 1500000, AT = [100, 300, 500, 1000], P = +(process.env.ECON_P || 300), RESERVE = Math.ceil(Math.max(MIN_Z + KIT.zetsumitsu.use, (KIT.zetsumitsu.gear + KIT.zetsumitsu.use) / 0.3) / (100 * W)) * 100 * W + 500 * W;
  const MIN = { normal: 0, kimitsu: 300000, gokuhi: 750000, zetsumitsu: 1500000 }, cost = (t) => KIT[t].gear + KIT[t].use;
  const side = (3 * 25000 + (3 * 175000) / 7 + 100000 + (3 * 160000) / 7) / 5;
  const jpAvg = sum(JP.JACKPOT_IDS.map((id) => JP.JACKPOT_ITEMS[id].price)) / JP.JACKPOT_IDS.length;
  const ALL = { list: ONE, intel: 0.8, escort: 0.5, boss: 5, ops: 10, show: 1, auction: 3, donate: true };
  const NOCOS = { list: FUNC, intel: 0.5, escort: 0.2, boss: 10, ops: 20, show: 0, auction: 0, donate: false };
  const MID = { list: HALF, intel: 0.5, escort: 0.2, boss: 10, ops: 20, show: 0.2, auction: 1, donate: false };
  // [条件名, 使い方, 改善の有無]
  const CASES = [
    ['使わない', null, {}],
    ['使わない＋資金の支援', null, { help: true }],
    ['見た目なし 改善前', NOCOS, { hunt: OLD_HUNT, noIncome: true }],
    ['見た目なし 改善後', NOCOS, { help: true, guard: true }],
    ['ふつう 改善前', MID, { hunt: OLD_HUNT, noIncome: true }],
    ['ふつう 改善後', MID, { help: true, guard: true }],
    ['全部買う 改善前', ALL, { hunt: OLD_HUNT, noIncome: true }],
    ['全部買う 改善後', ALL, { help: true, guard: true }],
    ['全部買う 改善後・確認を無視', ALL, { help: true }],
  ];
  const LOW = SK.LOW_FUNDS, res = {};
  const simulate = (layer, who, o, m) => {
    reseed(`sinks:${layer}`);
    const at = AT.map(() => []), t = { income: 0, one: 0, rec: 0, cosRec: 0, donate: 0, broke: 0, bare: 0, bareRaids: 0, loan: 0, hunts: 0 };
    for (let p = 0; p < P; p++) {
      const uses = m.help && (p % 10) < (m.follow ?? 1) * 10;   // 支給装備の提示を受ける人の割合
      let money = 300000, next = 0, broke = false, bare = false, stock = 1, aid = -1;
      for (let i = 1; i <= AT.at(-1); i++) {
        if (i > 1 && (i - 1) % 5 === 0) stock = Math.min(5, stock + 1);   // 初級チケット: 1日(=5出撃)に1枚、5枚まで
        let tier = 'normal';
        for (const x of TIERS) if (money * 0.3 >= cost(x) && money >= MIN[x] + KIT[x].use) tier = x;
        if (money < cost('normal')) broke = true;
        let loan = false;
        if (uses && money < LOW) {   // 低資金の案内（無料券をすすめる）と緊急支給（券が無くて装備も買えない時、1日1枚）
          if (!stock && money < cost('normal') && aid !== Math.floor((i - 1) / 5)) { stock = 1; aid = Math.floor((i - 1) / 5); }
          if (stock) { stock--; loan = true; tier = 'normal'; t.loan++; }
        }
        const poor = !loan && money < cost('normal'); if (poor) { bare = true; t.bareRaids++; }
        const guard = m.guard ? Math.max(LOW, 2 * cost(tier)) : 0;
        const pay = (v, k) => { if (v > money || (m.guard && money - v < guard)) return false; money -= v; t[k] += v; return true; };
        const can = (v) => v <= money * 0.05;   // 繰り返しは所持金の5%までの物だけ使う
        let intel = false, hunt = false, esc = false;
        if (o && !loan && !poor) {
          if (Math.random() < o.intel && can(SK.INTEL_FEE[tier])) intel = pay(SK.INTEL_FEE[tier], 'rec');
          if (Math.random() < o.escort && can(ESCORT)) esc = pay(ESCORT, 'rec');
          const fee = (m.hunt || HUNT)[tier];
          if (i % o.boss === 0 && can(fee)) { hunt = pay(fee, 'rec'); if (hunt) t.hunts++; }
        }
        let r, inc;
        if (loan) { r = raid(layer, 'normal', LAYER[layer].live); inc = (r.haul || 0) + side; }
        else { r = raid(layer, tier, LAYER[layer].live, poor, hunt); inc = r.net + side; }
        if (r.alive) { inc += r.big || 0; if (Math.random() < 0.0052) inc += 12000000; if (Math.random() < JP.JACKPOT_P[tier]) inc += jpAvg; }
        if (intel && !m.noIncome) inc += SK.INTEL_FEE[tier] * INTEL_BACK[tier] * Math.min(1, LAYER[layer].live / 0.55);
        const before = money; money = Math.max(0, money + inc); t.income += money - before;
        if (o) {
          if (i % o.ops === 0) { const f = OPS.filter(can).at(-1); if (f) pay(f, 'rec'); }
          if (r.alive && Math.random() < o.show) { const s = SK.SHOWS.filter((x) => can(x.fee)).at(-1); if (s) pay(s.fee, 'cosRec'); }
          while (next < o.list.length && money - o.list[next].price >= RESERVE) pay(o.list[next++].price, 'one');
          if (i % WEEK === 0) for (const a of AUCTION.slice(0, o.auction)) if (money - a >= 5000 * W) pay(a, 'cosRec');
          if (o.donate && money - DONATE >= 30000 * W) pay(DONATE, 'donate');
        }
        const k = AT.indexOf(i); if (k >= 0) at[k].push(money);
      }
      if (broke) t.broke++; if (bare) t.bare++;
    }
    res[`${layer}/${who}`] = { at: at.map((a) => [quant(a, 0.1), quant(a, 0.5), quant(a, 0.9)]), t };
    log(layer, who, `破産 ${(t.broke * 100 / P).toFixed(1)}% 手ぶら ${(t.bare * 100 / P).toFixed(1)}%`, res[`${layer}/${who}`].at.map((x) => man(x[1])).join(' / '));
    return res[`${layer}/${who}`];
  };
  for (const layer of Object.keys(LAYER)) for (const [who, o, m] of CASES) simulate(layer, who, o, m);
  const followRows = [];
  for (const layer of ['初心者', '一般']) for (const [who, o, guard] of [['使わない', null, false], ['見た目なし', NOCOS, true], ['ふつう', MID, true], ['全部買う', ALL, true]]) {
    followRows.push([layer, who, ...[0, 0.2, 0.5, 1].map((f) => { const { t } = simulate(layer, `${who} 使用率${f * 100}%`, o, { help: true, guard, follow: f }); return `${(t.broke * 100 / P).toFixed(1)}%（${(t.bare * 100 / P).toFixed(1)}%）`; })]);
  }

  // 指名討伐で増える収入（1回分）と料金
  const huntRows = [];
  for (const layer of Object.keys(LAYER)) for (const tier of TIERS) {
    const ev = (h) => { reseed(`hunt:${layer}/${tier}`); let s = 0; for (let i = 0; i < 4000; i++) { const r = raid(layer, tier, LAYER[layer].live, false, h); s += r.net + (r.alive ? r.big || 0 : 0); } return s / 4000; };
    const gain = ev(true) - ev(false); huntRows.push([layer, tier, man(HUNT[tier]), man(gain), `${Math.round(gain * 100 / HUNT[tier])}%`]);
  }

  // ---- 文書
  const cell = (x) => `${man(x[1], 0)}（${man(x[0], 0)}〜${man(x[2], 0)}）`;
  const main = [], brk = [];
  for (const layer of Object.keys(LAYER)) for (const [who] of CASES) {
    const { at, t } = res[`${layer}/${who}`], per = (v) => man(v / P, 0);
    main.push([layer, who, ...at.map(cell)]);
    brk.push([layer, who, `${(t.broke * 100 / P).toFixed(1)}%`, `${(t.bare * 100 / P).toFixed(1)}%`, (t.bareRaids / P).toFixed(1), (t.loan / P).toFixed(1), man(t.income / P / 1000), per(t.one), per(t.rec), per(t.cosRec), per(t.donate), (t.hunts / P).toFixed(1)]);
  }
  const md = `# お金の使い道の設計と試算（ECO-018 第1段階）

作り直し: \`node tools/economy/sim.mjs --sinks\`（この文書はスクリプトが丸ごと書き出す。仮定は tools/economy/sinks-plan.mjs）。
決定（2027-01-02）: 追加案は基本すべて採用。指名討伐は ノーマル50万 / 機密150万 / 極秘400万 / 絶密800万。出撃収入は下げない。所持金は変えない。支出は任意。税・没収・維持費・消去なし。ダイヤは固定。

## 実装した支出と資金不足対策

- 繰り返し: 偵察情報（脱出・敵情の種類を追加）、上級護衛、指名討伐、特別作戦の再挑戦と「極限作戦」（1億）、週替わりの記念銘板（3,000万/1億/3億）、復興事業への出資（1口1,000万）、脱出演出。
- 一度きり: 赤武器の専用パーツの値上げ（決定済みの値段。M7本体90万）、討伐工房の蜂群（15万）。
- 資金不足対策: ①支払うと所持金が「装備2回分（最低${man(LOW, 0)}万）」を下回る時に確認 ②低資金の時に支給装備（初級チケット）を出撃前に自動で提示（1回押すと出撃） ③装備も買えず券も無い時は緊急支給（1日1枚）。
- 未実装: MASTER CUSTOM 保険、見た目の新規3D品、女性キャラ向け、羅刹・白虹・宵闇の専用パーツ（3Dが無い）。

## 支給装備を使う人の割合ごとの破産率（カッコ内は装備なしで出た人の割合）

${table(['腕前', '支出', '使用率0%', '20%', '50%', '100%'], followRows)}
## 破産率と内訳（1000出撃、1人あたり平均。金額は万₵）

${table(['腕前', '条件', '破産率（一度でも装備代未満）', '装備なしで出た人', '装備なしの出撃数', '無料・支給の出撃数', '1出撃の収入', '一度きり', '繰り返し（遊び）', '繰り返し（見た目）', '出資', '指名討伐の回数'], brk)}
## 所持金（万₵、中央値（下位10%〜上位10%））

${table(['腕前', '条件', ...AT.map((n) => `${n}回`)], main)}
## 指名討伐の料金と増える収入（1回分の期待値、万₵）

${table(['腕前', '難度', '料金', '増える収入', '回収率'], huntRows)}
## 仮定（実際のプレイ記録ではない）

- 各 ${P} 人 × 1000 出撃、新規 30万から。抽選と値段はゲームの関数、行動は sim.mjs の LAYER。収入には超高額品・ダイヤ・大当たり・依頼などを含む。
- 「改善前」は承認前の案（指名討伐 100/200/400/800万、追加収入を数えない、支援なし）。初級チケットは改善前には使わない仮定（これまでの試算と同じ）、改善後は低資金の人が案内どおり使う仮定。初級チケットは1日（5出撃）1枚・5枚まで。
- 低資金（50万未満）で出撃しようとすると支給装備が自動で提示され、1回押すと出撃する。上の表は提示を受ける人の割合ごと。「改善後」の行は全員が受ける場合。
- 「確認」は、出た人が支払いをやめる仮定。「確認を無視」は全員がそのまま払う場合。
- 繰り返しは所持金の5%以内の物だけ。頻度は 見た目なし/ふつう/全部 で、偵察 50/50/80%、上級護衛 20/20/50%、指名討伐 10/10/5回に1回、特別作戦 20/20/10回に1回。
- 指名討伐は首領と護衛が必ず出て戦利品を取る。偵察は intel.md の実測の回収率を足す。上級護衛の収入増は数えない。
- 指名討伐は危険が増えて生還率が下がる分を入れていない。
`;
  fs.mkdirSync(`${ROOT}/docs/development`, { recursive: true });
  fs.writeFileSync(`${ROOT}/docs/development/economy-sinks.md`, md);
  log('wrote docs/development/economy-sinks.md');
}
