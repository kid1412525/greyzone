// 撃ってから着弾までに武器を持ち替えると、撃破の記録が持ち替えた武器の物になる（tasks.js raidKill と mastery.js は本物を動かす）
import { game, foe, V, ITEMS, NEW, OLD, dirTo, imp, W, f2 } from './sim.mjs';
const { Profile, newItem, meleeItem } = await imp('inventory.js'), T = await imp('tasks.js'), S = await imp('seasons.js'), M = await imp('mastery.js'), G = await imp('goals.js');
function run(K, wid, dist, swapMs, to) {
  const g = game(K), p = g.profile = Profile.starter(); g.world = { mapId: 'outskirts' }; p.equip.primary = newItem(wid); p.equip.secondary = newItem('w_px9'); const P = g.player; P.slot = 'primary'; P.kills = 0;
  Object.defineProperty(P, 'item', { get() { return P.slot === 'melee' ? meleeItem(p) : p.equip[P.slot]; } });      // player.js:100 と同じ
  T.raidStart(g); S.metaRaidStart(g); const s0 = { ...G.ensureGoals?.(p)?.s }; const wd = ITEMS[wid], o = new V(0, 1.62, 0);
  foe(g, 0, dist, { kind: 'drifter', hurt(part, res, from, by) { this.alive = false; S.metaKill(g, this, by, part); T.raidKill(g, this, part); } });
  let done = false; const t = p.equip.primary.ammoType; g.frame(1/60, () => g.fireBullet(o, dirTo(o, new V(0, 1.3 , dist)).add(new V(0, 0, 0)), t, P, wd)); const t0 = g.time;
  for (let i = 0; i < 120; i++) g.frame(1/60, () => { if (!done && (g.time - t0) * 1000 >= swapMs) { P.slot = to; done = true; } });
  const s = G.ensureGoals(p).s; return `近接の撃破+${(s.melee || 0) - (s0.melee || 0)} ${wd.short || wid}の熟練度+${f2(p.mastery.w[wid] || 0, 0)} 拳銃の熟練度+${f2(p.mastery.w.w_px9 || 0, 0)}`;
}
for (const [w, d] of [['w_kr556', 60], ['w_vk5', 60], ['w_vk5', 40], ['w_mr762', 120]]) { const ms = d / W.bulletSpeed(ITEMS[w]) * 1000;
  for (const to of ['melee', 'secondary']) console.log(`${w} ${d}m（弾が届くまで約${ms.toFixed(0)}ms）、撃って次のコマで${to === 'melee' ? 'ナイフ' : '拳銃'}へ | 前: ${run(OLD, w, d, 16, to)} | 今: ${run(NEW, w, d, 16, to)}`); }
process.exit(0);
