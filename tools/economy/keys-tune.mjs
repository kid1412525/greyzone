// 鍵の部屋の中身を、鍵と難度ごとに「回収に要る割合 45%」へ合わせて src/room-tune.js を書く。
// 得すぎる組は部屋の回数の倍率を下げ、足りない組は部屋の組（supply.js の THEMES）の品を足す。鍵の値段・回数・普通の箱は変えない。
// 使い方: node tools/economy/keys-tune.mjs [--write]   ECON_KEYS で絞る
import fs from 'node:fs';
import { keyStats, KEYS, TIER_ORDER } from './keys.mjs';
import { ROOT, load } from './lib.mjs';
const S = await load('supply.js'), { ECON_TABLE } = await load('econ-table.js');
const AIM = 0.45, LO = 0.43, HI = 0.47, TRIALS = 20000;
/** 元の倍率から始める。第5ガレージ・工具庫・艇庫は普通の抽選をやめて部屋の品だけにする */
const THEMED_ONLY = ['key_gar', 'key_dm_tool', 'key_dm_boat'];
const out = { ...S.ROOM }, round = (v) => Math.round(v * 1000) / 1000;
for (const { map, r, key } of KEYS) {
  const [, price, , , , uses] = ECON_TABLE[key], base = [].concat(S.ROOM[key]?.[0] ?? 0), k0 = THEMED_ONLY.includes(key) ? 0 : Array.isArray(S.ROOM[key]?.[1]) ? 1 : S.ROOM[key]?.[1] ?? 1;
  const downs = [], ks = [], qs = [], note = [];
  for (const [ti, tier] of TIER_ORDER.entries()) {
    let down = base[ti] ?? base[0];
    const pct = (k, q) => keyStats(map, tier, r, price, uses, 0.5, { down, k, q }, TRIALS).pct;
    const bisect = (lo, hi, set, richerWhenUp) => { let best = null; for (let i = 0; i < 9; i++) { const md = (lo + hi) / 2, v = set(md); if (!best || Math.abs(v - AIM) < Math.abs(best[1] - AIM)) best = [md, v]; if (v >= LO && v <= HI) break; if ((v > AIM) === richerWhenUp) lo = md; else hi = md; } return best; };
    const addItems = (k) => { let hi = 1; while (pct(k, hi) > AIM && hi < 8) hi *= 2; return bisect(0, hi, (v) => pct(k, v), true); };
    let k = k0, q = 0, p = pct(k, 0);
    if (p > HI) [q, p] = addItems(k);
    else if (p < LO) {
      const min = 0.05;
      let pm = pct(min, 0), none = pm < LO ? pct(0, 0) : 1;
      if (none < LO && !down) { down = 1; p = pct(k0, 0); pm = pct(min, 0); none = pm < LO ? pct(0, 0) : 1; }   // それでも得 → 金庫類を普通の箱にする
      if (p > HI) [q, p] = addItems(k);
      else if (p < LO) {
        if (pm < LO) { k = 0; if (none > HI) [q, p] = addItems(0); else p = none; }   // 普通の抽選をやめて部屋の品だけで合わせる
        else if (pm <= HI) { k = min; p = pm; } else [k, p] = bisect(min, k0 || 1, (v) => pct(v, 0), true);
      }
    }
    downs.push(down); ks.push(round(k)); qs.push(round(q)); note.push(Number.isFinite(p) ? `${Math.round(p * 100)}%` : '不可');
  }
  out[key] = [downs.every((d) => d === downs[0]) ? downs[0] : downs, ks, qs];
  process.stdout.write(`${key} ${note.join(' / ')}  down=${downs.join(',')} k=${ks.join(',')} q=${qs.join(',')}\n`);
}
if (process.argv.includes('--write')) fs.writeFileSync(ROOT + '/src/room-tune.js', `// 自動生成: node tools/economy/keys-tune.mjs --write。手で直さない。鍵id: [格下げ, 回数の倍率, 上乗せの数]（後ろ2つは ノーマル・機密・極秘・絶密）\nexport const TUNE = {\n${Object.entries(out).map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`).join('\n')}\n};\n`);
process.exit(0);
