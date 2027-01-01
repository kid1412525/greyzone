// 抽選は値段の変更で1品も変わらない: 全部の箱を難度ごとに同じ乱数で引いた指紋を、変更前の記録と比べる。
// 記録し直す: node tools/economy/test/t-e2-draw.mjs --write （供給を意図して変えた時だけ）
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { test, done, assert, DATA, LOOT_TABLES, HR, Inv, Rar, reseed } from './h.mjs';
const FILE = path.join(DATA, 'draw-fingerprint.json');
const now = {};
for (const tier of HR.RAID_TIER_ORDER) for (const name of Object.keys(LOOT_TABLES).sort()) {
  HR.setRaidTier(tier); HR.setHighRate(false); HR.setRaidMap('outskirts'); HR.setMeleeSeen([]);
  reseed(`fp:${tier}:${name}`);
  const h = crypto.createHash('sha1');
  for (let i = 0; i < 60; i++) for (const it of Inv.generateLoot(name).items) h.update(`${it.id}:${it.count}:${it.x},${it.y};`);
  now[`${tier}:${name}`] = h.digest('hex').slice(0, 12);
}
HR.setRaidTier('normal');
if (process.argv.includes('--write')) { fs.writeFileSync(FILE, JSON.stringify(now, null, 1) + '\n'); process.stdout.write(`記録した ${Object.keys(now).length} 件\n`); process.exit(0); }
await test('箱の中身の指紋が記録と同じ', () => {
  const was = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const diff = Object.keys(was).filter((k) => was[k] !== now[k]);
  assert.deepEqual(diff, [], `違う箱 ${diff.length}件: ${diff.slice(0, 5).join(' ')}`);
});
await test('表示の色は SSD だけ紫、抽選の色は青のまま', () => {
  assert.equal(Rar.shownRarity('l_ssd'), 3);
  assert.equal(Rar.shownRarity({ id: 'l_ssd' }), 3);
  assert.equal(Rar.rarityOf('l_ssd'), 2);
  assert.equal(Rar.shownRarity('l_gpu'), Rar.rarityOf('l_gpu'));
});
done('E2 抽選の凍結');
