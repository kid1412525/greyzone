// 出撃の終わりに飛んでいた弾が、次の射撃場・対戦に持ち越される
import fs from 'node:fs'; import { game, foe, V, ITEMS, NEW, root, dirTo } from './sim.mjs';
for (const [f, name] of [['src/main.js', 'startRaid'], ['src/main.js', 'endRaid'], ['src/ui/range-ui.js', 'enterRange'], ['src/ui/range-ui.js', 'exitRange'], ['src/online/duel.js', '  enter'], ['src/online/duel.js', '  leave']]) { const s = fs.readFileSync(root + '/' + f, 'utf8'), a = s.search(new RegExp(`(function |\\n  )${name.trim()}\\(`)), b = s.slice(a + 5).search(/\n(  )?\}/); console.log(f, name.trim(), '弾の一覧を空にする:', /\.bullets\b/.test(s.slice(a, a + 5 + b)) ? 'する' : 'しない', '/ throwables.clear:', /throwables\.clear/.test(s.slice(a, a + 5 + b))); }
const g = game(NEW), b = foe(g, 0, 90); const o = new V(0, 1.48, 90); g.frame(1/60, () => g.fireBullet(o, dirTo(o, new V(0, 1.2, 0)), 'a_9ap', b, ITEMS.w_vk5));   // 脱出した瞬間に飛んでいた敵の弾
console.log('出撃の終わり: 残っている弾', g.bullets.length); g.bots.bots = [];      // 拠点へ。updateRaid は動かないので弾は止まったまま
g.time += 300; g.run(30); console.log('5分後に射撃場へ入って0.5秒:', g.log.filter((e) => e.k === 'P.hurt').map((e) => `前の出撃の「${e.a[3].name}」の弾が自分に命中（${e.a[0]}）`).join() || '命中なし');
process.exit(0);
