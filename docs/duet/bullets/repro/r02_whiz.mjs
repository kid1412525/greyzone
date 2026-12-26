// 自分のすぐ前の遮蔽に当たった弾: かすめ音と画面の揺れ
import { game, foe, V, ITEMS, NEW, OLD, dirTo } from './sim.mjs';
const run = (K, wallZ, aim, h = 3) => { const g = game(K), b = foe(g, 0, 50); if (wallZ) g.phys.addBox(-3, 0, wallZ, 3, h, wallZ + 0.2); const o = new V(0, 1.48, 50); g.frame(1/60, () => g.fireBullet(o, dirTo(o, aim), 'a_556ap', b, ITEMS.w_kr556)); g.run(60); return `音${g.log.filter((e) => e.k === 'sfx:whiz').length} 揺れ${g.log.filter((e) => e.k === 'shake').length}`; };
for (const [n, w, a, h] of [['遮蔽なし、頭の横0.6m', 0, new V(0.6, 1.62, 0)], ['0.8m前の壁に着弾', 0.8, new V(0.3, 1.5, 0)], ['1.5m前の壁に着弾', 1.5, new V(0.3, 1.5, 0)], ['2.5m前の壁に着弾', 2.5, new V(0.3, 1.5, 0)], ['0.8m前の低い遮蔽(1.2m)に着弾', 0.8, new V(0.2, 0.9, 0), 1.2]]) console.log(n.padEnd(20), '前:', run(OLD, w, a, h), ' 今:', run(NEW, w, a, h));
process.exit(0);
