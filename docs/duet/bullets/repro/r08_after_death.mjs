// 撃った人が倒れたあとも弾は残る
import { game, foe, V, ITEMS, NEW, OLD, dirTo } from './sim.mjs';
for (const K of [OLD, NEW]) { const g = game(K), b = foe(g, 0, 60), e = new V(0, 1.62, 0), m = new V(0, 1.48, 60); g.frame(1/60, () => { g.fireBullet(e, dirTo(e, new V(0, 1.3, 60)), 'a_556ap', g.player, ITEMS.w_kr556); if (b.alive && !g.log.some((q) => q.k === 'B.hurt')) g.fireBullet(m, dirTo(m, new V(0, 1.2, 0)), 'a_556ap', b, ITEMS.w_kr556); });
  g.player.hurt = (p) => { g.log.push({ t: g.time, k: 'P.hurt' }); g.player.alive = false; g.state = g.duelState || 'dying'; }; const H = b.hurt; b.hurt = (...a) => { H(...a); b.alive = false; }; g.run(20);
  console.log(K === OLD ? '前: 先に撃った側だけが当てる' : '今: 同じコマに撃ち合うと両方当たる', '|', g.log.filter((q) => /hurt/.test(q.k)).map((q) => q.k).join(' → ')); }
process.exit(0);
