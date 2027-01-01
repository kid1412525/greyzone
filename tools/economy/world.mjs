// 1つのマップを組み立てて、漁れる入れ物と鍵の部屋を数える（家具の3Dモデルは読まない）。baseline.mjs が子プロセスで呼ぶ。
import { ROOT, load, reseed } from './lib.mjs';
import fs from 'node:fs';
const [map, out] = process.argv.slice(2); reseed('world:' + map);
const { World } = await load('world.js'), { Physics } = await load('physics.js');
const w = new World({ children: [], add() {}, remove() {}, traverse() {}, fog: null, background: null }, new Physics(), { pbr: false, shadows: false }, 1, map);
const rooms = w.lockedRooms || [], inR = (l) => rooms.find((r) => l.x > r.rect.x0 - 0.1 && l.x < r.rect.x1 + 0.1 && l.z > r.rect.z0 - 0.1 && l.z < r.rect.z1 + 0.1 && (l.y || 0) > r.y0 - 0.5 && (l.y || 0) < r.y0 + 2.6);
fs.writeFileSync(out, JSON.stringify({ map, list: w.loot.map((l) => ({ type: l.type, table: l.table || l.type, room: inR(l)?.id || null, x: l.x, y: l.y || 0, z: l.z })), spawns: w.playerSpawns.map((s) => ({ x: s.x, z: s.z })), exits: w.extracts.map((e) => ({ x: e.x, z: e.z })), rooms: rooms.map((r) => ({ id: r.id, name: r.name, key: r.key })) }));
process.exit(0);
