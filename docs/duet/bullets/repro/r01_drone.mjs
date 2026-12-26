// 織女のドローン: 弾がドローンを通り過ぎた時ではなく、その先の壁か420mに着いた時に、その時点の場所で当たりを調べる
import { game, V, ITEMS, NEW, OLD, KIT, W, f2 } from './sim.mjs';
const R = 0.38, D = 20;
function shot(K, wid, v, back, dt = 1/60) {
  const g = game(K), wd = ITEMS[wid], sp = W.bulletSpeed(wd, wd.ammo), z = D; let hit = null; const o = new V(0, 1.62, 0);
  if (back) g.phys.addBox(-60, 0, D + back, 60, 30, D + back + 0.3);
  const tag = KIT.mark({ x: 0, y: 2.6, z, r: R, hit: () => { hit = g.time; } });
  g.move = (d) => { tag.x += v * d; };
  g.frame(dt);
  // 弾がドローンに届く時の位置をねらう（新しい処理だけ。最初の1歩と同じコマの1歩で 2/60 秒ぶん先に進む）
  const lead = K === NEW ? v * Math.max(0, D / sp - 2 * dt) : 0;
  const t0 = g.time + dt; g.frame(dt, () => g.fireBullet(o, new V(tag.x + lead, tag.y, tag.z).sub(o).normalize(), 'a_556ap', g.player, wd));
  g.run(120, dt); KIT.unmark(tag); return hit == null ? 'はずれ' : `命中 ${f2((hit - t0) * 1000, 0)}ms後`;
}
console.log(`ドローンは${D}m先、半径${R}m。真ん中を正確にねらった1発。横に動く速さ × ドローンの後ろの壁まで`);
for (const [wid] of [['w_kr556'], ['w_vk5']]) for (const back of [5, 15, 40, 0]) for (const v of [0, 0.5, 1, 2, 4, 6.8])
  console.log(wid, (W.bulletSpeed(ITEMS[wid]) + 'm/s').padEnd(8), (back ? `後ろ${back}mに壁` : '後ろは空').padEnd(10), `横${v}m/s`.padEnd(9), '前:', shot(OLD, wid, v, back).padEnd(12), '今:', shot(NEW, wid, v, back));
process.exit(0);
