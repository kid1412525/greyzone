// 1つのマップを組み立てて、難度ごとの漁り箱の一覧（実際の座標）と鍵の部屋を書き出す。試験（test/t-e16-intel.mjs）が子プロセスで呼ぶ。
// 画面なしでは three が代役なので LootContainers の座標は使えない。マップ定義の座標に同じ位置補正を通す。難度の追加箱は元の箱のそばに置く近似（実物はブラウザで確かめる）。
import { load, reseed } from './lib.mjs';
import fs from 'node:fs';
const [map, out] = process.argv.slice(2); reseed('world:' + map);
const { World } = await load('world.js'), { Physics } = await load('physics.js'), { placeLoot } = await load('maps/loot-fix.js');
const w = new World({ children: [], add() {}, remove() {}, traverse() {}, fog: null, background: null }, new Physics(), { pbr: false, shadows: false }, 1, map);
const base = w.loot.map((l0) => { const l = placeLoot(map, l0); return { type: l.type, table: l.table, x: l.x, y: (l.y || 0) + (l.hang ? l.hang - 0.42 : 0.3), z: l.z }; });
const tiers = {}, TYPES = ['jacket', 'jacket', 'jacket', 'toolbox', 'toolbox', 'medcase', 'weaponbox'];
for (const [tier, share] of Object.entries({ normal: 0, kimitsu: 0.35, gokuhi: 0.7, zetsumitsu: 0.9 })) {   // 割合は src/main.js の startRaid と同じ
  reseed(`world:${map}:${tier}`);
  tiers[tier] = [...base, ...Array.from({ length: Math.round(base.length * share) }, () => {
    const s = base[Math.floor(Math.random() * base.length)], a = Math.random() * Math.PI * 2, d = 0.9 + Math.random() * 1.6, type = TYPES[Math.floor(Math.random() * TYPES.length)];
    return { type, table: type, extra: true, x: s.x + Math.cos(a) * d, y: s.y, z: s.z + Math.sin(a) * d };
  })];
}
fs.writeFileSync(out, JSON.stringify({ map, rooms: (w.lockedRooms || []).map((r) => ({ id: r.id, key: r.key, rect: r.rect, y0: r.y0 })), tiers }));
process.exit(0);
