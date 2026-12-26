// 着弾の処理の途中で例外が出た時: 弾が一覧に残り、毎コマ当たり直す
import { game, foe, V, ITEMS, NEW, OLD, dirTo } from './sim.mjs';
for (const K of [OLD, NEW]) { const g = game(K); let dmg = 0, n = 0, err = 0, after = 0; foe(g, 0, 60, { hurt: (p, r) => { dmg += r.dmg; n++; } }); g.hud.hitMarker = () => { throw new Error('例: 表示の処理が失敗'); };
  const o = new V(0, 1.62, 0); for (let i = 0; i < 30; i++) { try { g.frame(1/60, () => { if (i === 0) g.fireBullet(o, dirTo(o, new V(0, 1.3, 60)), 'a_556ap', g.player, ITEMS.w_kr556); }); after++; } catch (e) { err++; } }
  console.log(K === OLD ? '前' : '今', `1発・30コマ: ダメージ${n}回 合計${dmg.toFixed(0)}、例外で途中終了したコマ${err}、弾より後ろの処理まで進んだコマ${after}`); }
process.exit(0);
