// 射撃場: 命中の判定（range.js onShot は本物）は撃った瞬間・直線。実際の弾は遅れて、落ちて届く
import { game, V, ITEMS, NEW, imp, W, f2, dirTo } from './sim.mjs';
const { RangeRuntime } = await imp('range.js');
function lane(wid, am, kind, d, sp = 0, opt = {}) {
  const g = game(NEW), wd = ITEMS[wid], r = Object.create(RangeRuntime.prototype); g.rangeMode = true; g.player.item = null; let rec = null; Object.assign(r, { game: g, dummies: [], plates: [], shots: 0, hits: 0, drill: { state: 'idle' }, record: (i) => { rec = { t: g.time, dist: i.dist }; }, drillHit() {} });
  const y = 1.35, R = opt.r || 0.36; let D = null, tgt; g.phys.addBox(-21, 0, -222, 21, 10, -214, 'sandbag');
  if (kind === 'plate') { const s = R * 0.86, b = g.phys.addBox(-s, y - s, -d - 0.025, s, y + s, -d + 0.025, 'metal'); b.rangeTarget = { kind: 'plate', d, name: '鋼板', swing: 0, flash: 0 }; tgt = new V(0, y, -d); }
  else { D = { up: true, k: 1, d, name: '人型', pos: new V(0, 0.12, -d), dmg: {}, total: 0, armor: null, helmet: null }; r.dummies.push(D); g.move = (t) => { D.pos.x += sp * t; }; tgt = new V(0, 1.4, -d); }
  r.hookFire(g); const o = new V(0, 1.62, 0); g.frame(1/60, () => { if (D) tgt.x = D.pos.x; g.fireBullet(o, dirTo(o, tgt), am, g.player, wd); }); const t0 = g.time; let real = null, best = 9;
  // 実際の弾が的の距離を通った時の、的の中心からのずれ
  const b = g.bullets[0], q = new V(); for (let i = 0; i < 90; i++) { if (real == null && b && b.s >= d) { g.arcPoint(b, d, q); real = { ms: (g.time - t0) * 1000, dy: q.y - tgt.y, dx: D ? D.pos.x - q.x : 0 }; } g.frame(1/60); }
  const land = g.log.find((e) => e.k === 'impact'); return { rec, real, land: land && { ms: (land.t - t0) * 1000, plate: !!land.a[0].box?.rangeTarget } };
}
console.log('鋼板（中心をねらう。照準は標準の距離合わせ）');
for (const [w, a] of [['w_px9', 'a_9fmj'], ['w_vk5', 'a_9fmj'], ['w_kr556', 'a_556fmj'], ['w_mr762', 'a_762fmj']]) for (const [d, r] of [[50, 0.36], [100, 0.5], [200, 0.8]]) { const x = lane(w, a, 'plate', d, 0, { r }); console.log(' ', w.padEnd(8), `${d}m`.padEnd(5), `画面: ${x.rec ? '命中 0ms' : 'はずれ'}  実際の弾: ${x.land ? `${x.land.plate ? '鋼板に' : '鋼板をはずれて地面・土手に'} ${f2(x.land.ms, 0)}ms後` : '-'}  落ち込み ${f2(-(W.ballisticsOf(ITEMS[w]).zero * d - d * d) * 4.905 / W.ballisticsOf(ITEMS[w]).vel ** 2)}m`); }
console.log('動く人型（中心をねらう。120mの的は最大2.58m/s、60mは1.97m/s）');
for (const [w, a] of [['w_vk5', 'a_9fmj'], ['w_kr556', 'a_556fmj']]) for (const [d, v] of [[60, 1.97], [120, 2.58]]) { const x = lane(w, a, 'dummy', d, v); console.log(' ', w.padEnd(8), `${d}m`.padEnd(5), `画面: ${x.rec ? '命中 0ms' : 'はずれ'}  同じねらいを出撃で動く敵に撃つと: 弾が着く時には${f2(x.real?.dx)}m先（胴の半径0.2m）`); }
process.exit(0);
