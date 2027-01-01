// 赤い銃が箱1つから出る数（難度×表）。node tools/economy/redguns.mjs [--write 名前]  ECON_R=回数
import fs from 'node:fs';
import path from 'node:path';
import { Inv, HR, reseed, DATA, log } from './lib.mjs';
const N = +(process.env.ECON_R || 40000), GUNS = new Set(['w_m7', 'w_mrad', 'w_kb']);
export const TABLES = ['airdrop', 'convoy', 'lk_weapons', 'lk_military'];
export function measure(n = N) {
  const out = {};
  for (const tier of HR.RAID_TIER_ORDER) for (const t of TABLES) {
    HR.setRaidTier(tier); HR.setHighRate(false); HR.setRaidMap('outskirts'); HR.setMeleeSeen([]); reseed(`rg:${tier}:${t}`);
    const bonus = t === 'convoy' ? { normal: 0, kimitsu: 2, gokuhi: 4, zetsumitsu: 5 }[tier] : 0;
    let c = 0; for (let i = 0; i < n; i++) for (const it of Inv.generateLoot(t, Math.random, bonus).items) if (GUNS.has(it.id)) c++;
    out[`${tier}:${t}`] = c / n;
  }
  HR.setRaidTier('normal');
  return out;
}
if (process.argv[1]?.endsWith('redguns.mjs')) {
  const r = measure(), w = process.argv.indexOf('--write');
  if (w > 0) fs.writeFileSync(path.join(DATA, process.argv[w + 1] + '.json'), JSON.stringify(r, null, 1) + '\n');
  log(JSON.stringify(r));
  process.exit(0);
}
