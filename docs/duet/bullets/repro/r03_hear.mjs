// はずれ弾で敵が気づく時刻と、敵に伝わる自分の位置
import { game, foe, V, ITEMS, NEW, OLD, W, f2 } from './sim.mjs';
for (const [wid, am, back] of [['w_kr556', 'a_556ap', 0], ['w_vk5', 'a_9ap', 0], ['w_vk5', 'a_9sub', 0], ['w_kr556', 'a_556ap', 10]]) for (const K of [OLD, NEW]) {
  const g = game(K), b = foe(g, 1.5, 40); if (back) g.phys.addBox(-60, 0, 40 + back, 60, 30, 41 + back); g.move = (d) => { g.player.pos.x += 5.7 * d; };   // 撃ってすぐ横へ走る
  const o = new V(0, 1.62, 0), d = new V(0, back ? 0 : 0.03, 1).normalize(); g.player.pos.x = -5.7 / 60; g.frame(1/60, () => g.fireBullet(o, d, am, g.player, ITEMS[wid])); const t0 = g.time; g.run(150);
  const e = g.log.find((q) => q.k === 'hear'); console.log(wid, am.padEnd(8), (back ? `後ろ${back}mに壁` : '後ろは空').padEnd(9), K === OLD ? '前' : '今', e ? `${f2((e.t - t0) * 1000, 0)}ms後に気づく。伝わる位置は撃った所から${f2(e.a[0].x, 1)}mずれ` : '気づかない');
}
process.exit(0);
