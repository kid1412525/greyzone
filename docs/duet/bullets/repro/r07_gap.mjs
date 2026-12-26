// コマの継ぎ目: 近づいてくる相手を弾がすり抜ける割合
import { game, foe, V, ITEMS, NEW, dirTo, f2 } from './sim.mjs';
for (const [who, sp, fps] of [['自分', 5.7, 60], ['自分', 7.4, 60], ['自分', 5.7, 20], ['自分', 0, 60], ['敵', 4.6, 60], ['敵', 0, 60]]) { let miss = 0, N = 20000; for (let i = 0; i < N; i++) { const g = game(NEW), d0 = 30 + Math.random() * 50, me = who === '自分';
    const t = me ? g.player : foe(g, 0, 0, { yaw: 0 }); const b = me ? foe(g, 0, d0) : g.player; if (!me) t.pos.z = 0; g.move = (d) => { t.pos.z += sp * d; };
    const o = new V(0, 1.3, d0); g.frame(1/fps, () => g.fireBullet(o, new V(0, 0, -1), 'a_556ap', b, { ...ITEMS.w_kr556 })); g.run(20, 1/fps); if (!g.log.some((e) => e.k === (me ? 'P.hurt' : 'B.hurt'))) miss++; }
  console.log(`${who}が${sp}m/sで近づく・${fps}fps: 胴の真ん中への${N}発で、すり抜け ${miss} 発（${f2(miss / N * 100)}%）`); }
process.exit(0);
