// 亜音速弾: 速さは310m/sに抑えられるが、落ち方は銃の初速のまま
import { game, V, ITEMS, NEW, W, f2 } from './sim.mjs';
for (const w of ['w_px9', 'w_vk5', 'w_mpx', 'w_vector']) { const B = W.ballisticsOf(ITEMS[w]), v = W.bulletSpeed(ITEMS[w], 'a_9sub'), k = (u, d) => 4.905 / (u * u) * (B.zero * d - d * d); console.log(w, `初速${B.vel} 亜音速弾${v}`, [50, 75, 100].map((d) => `${d}m: 今${f2(k(B.vel, d))}m 速さに合わせると${f2(k(v, d))}m`).join(' / ')); }
process.exit(0);
