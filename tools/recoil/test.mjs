// 反動の自動テスト:  node tools/recoil/test.mjs
import { AimRecoil, recoverDelay, shotKick, weaponMul } from '../../src/recoil-core.js';
import { AIM_RECOIL, recoilOf } from '../../src/recoil-data.js';
import { ITEMS, guns, run, setup, seed, DEG, mods } from './rig.mjs';
import { perksAt, MASTERY_MAX } from '../../src/mastery.js';

let bad = 0;
const ok = (name, cond, note = '') => { if (!cond) bad++; process.stdout.write(`${cond ? 'OK' : 'NG'} ${name}${note ? `  (${note})` : ''}\n`); };
const rng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------------- 計算だけ（設計の試作の確認を本番ファイルで。単位は度） ----------------
const M4 = { v: 0.45, h: 0.2, first: 1.25, ramp: 4, peak: 1.15, sustain: 0.85, ret: 0.8, omega: 13, delay: 0.1, pv: { loop: 0, pts: [1, 1.05, 1, 0.95] }, ph: { loop: 8, pts: [0, 0.1, 0.25, 0.4, 0.5, 0.5, 0.4, 0.2, -0.1, -0.35, -0.5, -0.5, -0.3, -0.05, 0.2, 0.4, 0.5, 0.4, 0.2, 0] } };
function sim(W, seedN = 7) {
  const A = new AimRecoil(3), r = rng(seedN), view = [0, 0], at = [];
  for (let k = 0; k < 20 * 20 + 400; k++) {
    if (k % 20 === 0 && k / 20 < 20) { at.push([...view]); const q = shotKick(M4, A.n, W, 1, r); A.shot([q.p, q.y], M4); }
    const a = A.step(1 / 240, [0, 0], M4, recoverDelay(M4, 720)); view[0] += a[0]; view[1] += a[1];
  }
  return at;
}
{
  const u = sim(weaponMul([])), m = sim(weaponMul([{ v: 0.5, h: 0.5 }, { v: 0.6 }], true));
  const r = m.slice(1).flatMap((p, i) => [p[0] / u[i + 1][0], p[1] / u[i + 1][1]]);
  ok('計算: MASTER の倍率は縦・横とも全発でちょうど10%（段階2で使う）', r.every((x) => Math.abs(x - 0.1) < 1e-9));
  ok('計算: MASTER は部品の倍率と重ならない', weaponMul([{ v: 0.3, h: 0.3 }], true).v === 0.1);
}

// ---------------- データ ----------------
const missing = guns.filter((id) => !AIM_RECOIL[id]), extra = Object.keys(AIM_RECOIL).filter((id) => !ITEMS[id]);
ok(`データ: 全${guns.length}丁がそろっている`, guns.length === 35 && !missing.length && !extra.length, [...missing, ...extra].join(' '));
ok('データ: 値が範囲内', Object.values(AIM_RECOIL).every((G) => G.ret >= 0.5 && G.ret <= 1 && G.omega >= 4 && G.omega <= 25 && (G.delay === 0.1 || G.delay === 0.25)));
ok('データ: 手で送る銃の指定が銃の定義と合う', guns.every((id) => (AIM_RECOIL[id].delay === 0.25) === ITEMS[id].modes.some((m) => m === 'bolt' || m === 'pump')));
ok('データ: 表に無い銃も既定値で動く', recoilOf({ _wid: 'w_new', modes: ['auto'] }).omega > 0);

// ---------------- 本物の player.js: FPS に依存しない ----------------
const FPS = [30, 60, 90, 120, 144];
{
  let worstPos = 0, worstEnd = 0, worstT = 0, worstRate = 0, where = '';
  for (const id of guns) {
    const d = mods.wstats({ id, mods: {} }), auto = d.modes[0] === 'auto';
    const shots = auto ? 20 : d.modes[0] === 'semi' ? 6 : 3;
    // 単発の銃は引き直す時刻がフレームに丸まるので、間隔を決めて撃つ
    const variable = () => { const j = rng(3); return () => 0.005 + j() * 0.03; };
    const base = run({ id, shots, fps: 60 });
    if (!auto) continue;
    for (const c of [...FPS.map((fps) => ({ fps })), { dt: variable() }]) {
      const a = run({ id, shots, ...c });
      a.dirs.forEach((p, i) => { const e = Math.max(Math.abs(p[0] - base.dirs[i][0]), Math.abs(p[1] - base.dirs[i][1])) * DEG; if (e > worstPos) { worstPos = e; where = id; } });
      worstEnd = Math.max(worstEnd, Math.abs(a.end[0] - base.end[0]) * DEG, Math.abs(a.end[1] - base.end[1]) * DEG);
      a.log.forEach((s, i) => { worstT = Math.max(worstT, Math.abs((s.t - a.log[0].t) - (base.log[i].t - base.log[0].t))); });
      const rate = 60 * (a.log.length - 1) / (a.log.at(-1).t - a.log[0].t);
      worstRate = Math.max(worstRate, Math.abs(rate / d.rpm - 1));
    }
  }
  ok('FPS 30/60/90/120/144/変動: 連射の各発の位置の差 0.01度未満', worstPos < 0.01, `最大 ${worstPos.toExponential(2)}度 ${where}`);
  ok('FPS: 撃ち終わりの位置の差 0.01度未満', worstEnd < 0.01, `最大 ${worstEnd.toExponential(2)}度`);
  ok('FPS: 発射の時刻が同じ', worstT < 1e-6, `最大 ${worstT.toExponential(1)}秒`);
  ok('FPS: 連射速度が表示どおり ±1%', worstRate < 0.01, `最大 ${(worstRate * 100).toFixed(3)}%`);
}
// 単発の銃: 撃つ時刻を固定して、戻りの軌跡が同じか（フレームの区切りを 1/6 秒の倍数でそろえる）
{
  let worst = 0;
  for (const id of guns.filter((id) => ITEMS[id].modes[0] !== 'auto')) {
    const pos = FPS.map((fps) => {
      const S = setup({ id });
      for (let i = 1; i <= fps * 3; i++) { const press = i === 1; S.step(1 / fps, { fire: press, press }); if (i === fps / 6 || i === fps * 3) (S.at ||= []).push(S.P.pitch); }
      return S.at;
    });
    // 発射はどの FPS でも1フレーム目の終わりなので、経った時間の差(最大 1/30−1/144 秒)は撃ち終わり3秒後で比べる
    worst = Math.max(worst, ...pos.map((p) => Math.abs(p[1] - pos[1][1]) * DEG));
  }
  ok('FPS: 単発・ボルト・ポンプの戻った位置が同じ', worst < 0.01, `最大 ${worst.toExponential(2)}度`);
}
// 1フレームに1発を超える時も数が合う
{
  const a = run({ id: 'w_rx9', shots: 30, fps: 12 }), rate = 60 * (a.log.length - 1) / (a.log.at(-1).t - a.log[0].t);
  ok('フレームが長くても撃ち漏らさない（12FPS・1150発/分）', Math.abs(rate / a.d.rpm - 1) < 0.01, `${rate.toFixed(0)}発/分`);
}
// 引き金を離した分は貯まらない
{
  const S = setup({ id: 'w_kr556' });
  for (let i = 0; i < 30; i++) S.step(1 / 60, { fire: true, press: i === 0 });
  for (let i = 0; i < 60; i++) S.step(1 / 60);
  const n = S.g.recoilLog.length; S.step(0.05, { fire: true, press: true });
  ok('引き直した時は1発だけ（貯めない）', S.g.recoilLog.length === n + 1);
  S.step(1 / 60, { fire: true });
  ok('引き直した直後は間隔を空ける', S.g.recoilLog.length === n + 1);
}

// ---------------- 抑えた分を戻さない ----------------
{
  let low = 0, where = '', endMax = 0;
  for (const id of guns) for (const fps of [30, 144]) {
    const d = mods.wstats({ id, mods: {} }), a = run({ id, fps, pull: 'full', shots: d.modes[0] === 'auto' ? 20 : 3 });
    if (a.low * DEG < low) { low = a.low * DEG; where = id; }
    endMax = Math.max(endMax, Math.abs(a.end[0] * DEG));
  }
  ok('全35丁: 手で抑えきった後に狙いより下がらない（0.1度未満）', low > -0.1, `一番下 ${low.toFixed(3)}度 ${where}、最後の位置 最大 ${endMax.toFixed(2)}度`);
  const half = run({ id: 'w_kr556', pull: 3.2 / DEG }), none = run({ id: 'w_kr556' });
  ok('半分だけ抑えた時も最初の狙いより下がらない', half.low * DEG > -0.1 && half.end[0] > -0.001, `抑えない時 ${(none.end[0] * DEG).toFixed(2)}度、半分 ${(half.end[0] * DEG).toFixed(2)}度、頂点 ${(none.peak * DEG).toFixed(2)}度`);
  ok('抑えない時は戻る', none.end[0] < none.peak * 0.4 && none.end[0] > 0);
}
// 連射中は戻りが入らない / 戻りは滑らか
{
  for (const id of ['w_kr556', 'w_br762', 'w_m1a']) {
    const a = run({ id, mode: 'auto', fps: 240 }), lastT = a.log.at(-1).t, burst = a.tr.filter((x) => x[0] <= lastT);
    ok(`${id}: 連射中は下がらない`, burst.every((x, i) => !i || x[1] >= burst[i - 1][1] - 1e-9));
    const S = a.tr.filter((x) => x[0] > lastT + 0.1), vel = S.slice(1).map((x, i) => (S[i][1] - x[1]) * 240 * DEG), vm = Math.max(...vel);
    ok(`${id}: 戻りは静かに始まり静かに終わる`, vel[0] < vm * 0.6 && vel.at(-1) < vm * 0.03 && vel.every((v) => v > -0.5), `最高 ${vm.toFixed(1)}度/秒、始め ${vel[0].toFixed(1)}、終わり ${vel.at(-1).toFixed(2)}`);
  }
}
// 戻っている間の操作
{
  const S = run({ id: 'w_kr556', tail: 0.15 }), P = S.P, p0 = P.pitch;
  for (let i = 0; i < 120; i++) S.step(1 / 60, { down: i === 0 ? -1 / DEG : 0 });   // 上へ1度
  const q = run({ id: 'w_kr556', tail: 0.15 }); for (let i = 0; i < 120; i++) q.step(1 / 60);
  ok('戻り中に逆らって動かすと、その分は戻らない', P.pitch - q.P.pitch > 1.9 / DEG, `差 ${((P.pitch - q.P.pitch) * DEG).toFixed(2)}度、撃ち終わり ${(p0 * DEG).toFixed(1)}度`);
  const T = run({ id: 'w_kr556', tail: 0.15 }), t0 = T.P.pitch; T.step(1 / 60, { right: 10 / DEG });
  for (let i = 0; i < 120; i++) T.step(1 / 60);
  ok('大きく振ったら戻りを止める', Math.abs(T.P.pitch - t0) * DEG < 0.05, `下がり ${((t0 - T.P.pitch) * DEG).toFixed(2)}度`);
}
// 上の限界 / 持ち替え
{
  const S = setup({ id: 'w_br762', mode: 'auto' }); S.P.pitch = 1.44;
  for (let i = 0; i < 60; i++) S.step(1 / 60, { fire: true, press: i === 0 });
  for (let i = 0; i < 120; i++) S.step(1 / 60);
  ok('真上の限界で撃っても、撃ち始めより下へは戻らない', S.P.pitch >= 1.44 - 0.001, `${S.P.pitch.toFixed(3)}`);
  const W = run({ id: 'w_kr556', tail: 0.02 }); W.P.equipCurrent(); const p = W.P.pitch; for (let i = 0; i < 60; i++) W.step(1 / 60);
  ok('持ち替えたら前の戻りは引き継がない', Math.abs(W.P.pitch - p) < 1e-9);
}
// 500発/分の境目が無い: 連射速度だけ変えて上がり方を見る
{
  const keep = ITEMS.w_kr556.rpm;
  let jump = 0, at = 0;
  for (const fps of [30, 144]) {
    let was = null;
    for (let r = 400; r <= 1200; r += 5) {
      ITEMS.w_kr556.rpm = r;
      const p = run({ id: 'w_kr556', fps, tail: 0.3 }).peak;
      if (was && Math.abs(p / was - 1) > jump) { jump = Math.abs(p / was - 1); at = r; }
      was = p;
    }
  }
  ITEMS.w_kr556.rpm = keep;
  ok('400〜1200発/分で隣どうし（5発/分刻み）の上がり方の差 2%未満', jump < 0.02, `最大 ${(jump * 100).toFixed(2)}% @${at}`);
}
// ---------------- 姿勢・熟練度 ----------------
{
  const first = (o) => { seed(5); const a = run({ id: 'w_kr556', shots: 1, tail: 0.1, seed: 5, ...o }); return a.log[0].p; };
  const base = first({});
  const near = (x, y) => Math.abs(x - y) < 1e-9;
  ok('しゃがみ: 反動 15% 軽減', near(first({ crouch: true }) / base, 0.85));
  ok('伏せ: 反動 30% 軽減（しゃがみと重ねない）', near(first({ prone: true }) / base, 0.7));
  ok(`熟練度 Lv${MASTERY_MAX}: 反動 5% 軽減`, near(first({ xp: 1e9 }) / base, 0.95) && near(perksAt(1).recoil, 1));
}
process.stdout.write(bad ? `失敗 ${bad} 件\n` : '全部通った\n');
process.exit(bad ? 1 : 0);
