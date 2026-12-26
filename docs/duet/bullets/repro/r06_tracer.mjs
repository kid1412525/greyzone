// 光の筋は人を無視して引かれる。曳光弾でない弾も毎発光る
import { game, foe, V, ITEMS, NEW, OLD, dirTo } from './sim.mjs';
for (const K of [OLD, NEW]) { let n = 0, len = 0, N = 2000; for (let i = 0; i < N; i++) { const g = game(K); foe(g, 0, 15); g.phys.addBox(-60, 0, 80, 60, 30, 81); const o = new V(0, 1.62, 0); g.fireBullet(o, dirTo(o, new V(0, 1.3, 15)), 'a_556fmj', g.player, ITEMS.w_kr556); g.run(12); const e = g.log.find((q) => q.k === 'tracer'); if (e) { n++; len += e.a[1].z; } }
  console.log(K === OLD ? '前' : '今', `普通の弾で筋が出た割合 ${(n / N * 100).toFixed(0)}%、15m先の敵に当てた時の筋の終わり ${(len / n).toFixed(1)}m`); }
process.exit(0);
