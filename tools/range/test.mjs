// 射撃場の計測と銃声の味付けの自動テスト:  node tools/range/test.mjs
import { newStats, addShot, addHit, addDamage, dpsOf, control } from '../../src/range-lab.js';
import { gunVoice, canOf, GUN_MIX } from '../../src/audio-defs.js';
import { ITEMS } from '../../src/items.js';

let bad = 0;
const ok = (name, c, note = '') => { if (!c) bad++; console.log(`${c ? 'OK' : 'NG'} ${name}${note ? `  (${note})` : ''}`); };

const S = newStats();
for (let i = 0; i < 6; i++) addShot(S, { p: 0.01, y: 0, t: i * 0.1, n: i }, { yaw: 0, pitch: 0 }, 'w_kr556|[]');
ok('反動: 1発目は原点、以後は上へ積み上がる', S.burst.kick[0][1] === 0 && S.burst.kick[5][1] > S.burst.kick[1][1]);
ok('反動: 照準が動かなければ制御は100点', control(S.burst).score === 100);
for (let i = 0; i < 4; i++) addShot(S, { p: 0.005, y: 0, t: 5 + i * 0.1, n: i }, { yaw: 0, pitch: 0 }, 'w_kr556|["md_comp"]');
ok('反動: カスタムを変えると前の構成が残る', S.prev?.kick.length === 6);
addShot(S, { p: 0.005, y: 0, t: 9, n: 0 }, { yaw: 0, pitch: 0 }, 'w_px9|[]');
ok('反動: 銃を持ち替えると前の構成は消える', S.prev === null);
const T = { };
for (let i = 0; i < 4; i++) addDamage(S, T, 30, i * 0.1, i === 3);
ok('DPS: 30ダメージを0.1秒ごと → 300', Math.abs(dpsOf(S.fight) - 300) < 1e-6);
ok('TTK: 4発 0.3秒', Math.abs(S.last.ttk - 0.3) < 1e-9 && S.last.n === 4);
addDamage(S, T, 30, 0.4, false);
ok('DPS: 倒した後は数え直す', dpsOf(S.fight) === null);
for (let i = 0; i < 250; i++) addHit(S, { i });
ok('着弾の履歴は200件まで', S.hits.length === 200 && S.hits[199].i === 249);

const guns = Object.keys(ITEMS).filter((k) => ITEMS[k].type === 'weapon' && ITEMS[k].caliber);
ok('銃声: どの銃・消音器でも音量の味付けは 0dB 以下', guns.every((g) => [false, true].every((s) => [null, ...Object.keys(ITEMS).filter((m) => ITEMS[m].suppressed)].every((m) => gunVoice(g, m, s).lv <= 0))));
const sig = guns.map((g) => { const d = ITEMS[g]; return `${d.sound || d.cls}:${JSON.stringify(gunVoice(g, null, false))}`; });
ok('銃声: 同じ録音の組を使う銃は1丁ずつ違う', new Set(sig).size === sig.length, `${guns.length}丁`);
ok('消音器: 種類の見分け', canOf('md_supp_c9') === 'compact' && canOf('md_supp_h84') === 'heavy' && canOf('md_supp_ti68') === 'titanium' && canOf('md_supp_multi') === 'multi' && canOf('md_supp556') === 'std' && canOf('md_m7_supp') === 'integral' && canOf(null) === 'integral');
ok('消音器: 消音なしでは消音器の味付けをしない', JSON.stringify(gunVoice('w_kr556', 'md_supp_h556', false)) === JSON.stringify(gunVoice('w_kr556', null, false)) && !!GUN_MIX.rifle);
process.exit(bad ? 1 : 0);
