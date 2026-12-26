// 対戦: 裏に回したタブ（画面の更新が止まる）に、相手の弾がたまる
import { game, foe, V, ITEMS, NEW, OLD } from './sim.mjs';
for (const K of [OLD, NEW]) { const g = game(K), riv = foe(g, 0, 20, { net: 'x', shown: true, faction: 'rival' }); g.phys.addBox(-60, 0, -40, 60, 30, -39); g.player.pos.x = 1;
  for (let i = 0; i < 600; i++) g.fireBullet(new V(0, 1.6, 20), new V(0, 0, -1), 'a_556ap', riv, ITEMS.w_kr556);   // 毎分600発で1分。コマは進まない
  const n0 = g.log.filter((e) => e.k === 'impact').length, left = g.bullets.length; g.log.length = 0; const t = process.hrtime.bigint(); g.frame(0.05); g.frame(0.05); const ms = Number(process.hrtime.bigint() - t) / 1e6; const c = (k) => g.log.filter((e) => e.k === k).length;
  console.log(K === OLD ? '前' : '今', `裏にいる間に着弾の処理 ${n0} 回、たまった弾 ${left}。戻って2コマで着弾${c('impact')}回・かすめ音${c('sfx:whiz')}回・揺れ${c('shake')}回`); }
process.exit(0);
