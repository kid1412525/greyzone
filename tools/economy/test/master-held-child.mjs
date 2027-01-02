// t-e20-master.mjs が呼ぶ: MASTER_LIVE=false で読み込んだゲームにセーブを読ませ、保存し直した中身と、伏せた側の状態を返す（ファイルは変えない）
import { registerHooks } from 'node:module';
import fs from 'node:fs';
registerHooks({ load(u, c, n) {
  if (u.endsWith('/src/master-flag.js')) return { format: 'module', shortCircuit: true, source: 'export const MASTER_LIVE = false;' };
  return n(u, c);
} });
const { ITEMS, Inv, load } = await import('../lib.mjs');
const { MASTER_PARTS } = await load('master-parts.js'), C = await load('collection.js'), F = await load('boss-forge.js'), L = await load('master-loot.js'), B = await load('base.js'), M = await load('mods.js');
const p = Inv.Profile.fromJSON(JSON.parse(fs.readFileSync(0, 'utf8')));
const saved = JSON.parse(JSON.stringify(p.toJSON()));
const ids = Object.keys(MASTER_PARTS);
const raw = [...p.base.mail.map((m) => m.item), ...p.insurance.claims.map((c) => c.item), ...p.insurance.policy.items.map((e) => e.snap)];
const back = raw.map((o) => Inv.deserializeItem(o));
const gun = p.equip.primary, bare = { ...gun, mods: {} }, a = M.wstats(gun), b = M.wstats(bare);
const claimed = B.claimAllMail(p);
process.stdout.write(JSON.stringify({
  saved,
  readable: back.every((it, i) => it && Object.keys(it.mods || {}).length === Object.keys(raw[i].mods || {}).length),
  claimed,
  noEffect: ['recoilV', 'recoilH', 'dmgMul', 'pierce', 'rpm', 'reloadMul'].every((k) => a[k] === b[k]) && !a.master,
  hidden: ids.every((id) => ITEMS[id] && !C.isCollectible(id)),
  noForge: !F.FORGE.some((r) => MASTER_PARTS[r.part]),
  noDrop: L.rollMasterDrop({ boss: 'kng', tier: 'zetsumitsu', profile: p, raid: {}, rnd: () => 0 }) === null,
}), () => process.exit(0));
