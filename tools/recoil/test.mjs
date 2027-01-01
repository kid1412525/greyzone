// 反動の自動テスト:  node tools/recoil/test.mjs
import { AimRecoil, recoverDelay, shotKick, weaponMul, gunPattern, FIRST_CAP, UNMODDED_V, gunPath, partMul, previewPath } from '../../src/recoil-core.js';
import { AIM_RECOIL, recoilOf, PATTERN, MOVE, MOVE_ADS, partRecoil, PART_FLOOR, patternOf } from '../../src/recoil-data.js';
import { rarityOf } from '../../src/rarity.js';
import { ITEMS, guns, run, setup, seed, DEG, mods } from './rig.mjs';
import { perksAt, MASTERY_MAX } from '../../src/mastery.js';

let bad = 0;
const ok = (name, cond, note = '') => { if (!cond) bad++; process.stdout.write(`${cond ? 'OK' : 'NG'} ${name}${note ? `  (${note})` : ''}\n`); };
const rng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------------- 計算だけ（設計の試作の確認を本番ファイルで。単位は度） ----------------
const M4 = { v: 0.45, h: 0.2, first: 1.25, ramp: 4, peak: 1.15, sustain: 0.85, ret: 0.8, omega: 13, delay: 0.1, pv: { loop: 0, pts: [1, 1.05, 1, 0.95] }, ph: { loop: 8, pts: [0, 0.1, 0.25, 0.4, 0.5, 0.5, 0.4, 0.2, -0.1, -0.35, -0.5, -0.5, -0.3, -0.05, 0.2, 0.4, 0.5, 0.4, 0.2, 0] } };
function sim(W, seedN = 7) {
  const A = new AimRecoil(1), r = rng(seedN), view = [0, 0], at = [];
  for (let k = 0; k < 20 * 20 + 400; k++) {
    if (k % 20 === 0 && k / 20 < 20) { at.push([...view]); const q = shotKick(M4, A.n, W, 1, r); A.shot([q.p, q.y], M4); }
    const a = A.step(1 / 240, [0, 0], M4, recoverDelay(M4, 720)); view[0] += a[0]; view[1] += a[1];
  }
  return at;
}
{
  const u = sim(weaponMul([])), m = sim(weaponMul([{ v: 0.5, h: 0.5 }, { v: 0.6 }], true));
  const r = m.slice(1).flatMap((p, i) => [p[0] / u[i + 1][0], p[1] / u[i + 1][1]]);
  ok('計算: MASTER の倍率は縦・横とも全発でちょうど10%（MASTER CUSTOM の公開で使う）', r.every((x) => Math.abs(x - 0.1) < 1e-9));
  ok('計算: MASTER は部品の倍率と重ならない', weaponMul([{ v: 0.3, h: 0.3 }], true).v === 0.1);
}

// ---------------- データ ----------------
const missing = guns.filter((id) => !AIM_RECOIL[id]), extra = Object.keys(AIM_RECOIL).filter((id) => !ITEMS[id]);
ok(`データ: 全${guns.length}丁がそろっている`, guns.length === 35 && !missing.length && !extra.length, [...missing, ...extra].join(' '));
ok('データ: 値が範囲内', Object.values(AIM_RECOIL).every((G) => G.ret >= 0.5 && G.ret <= 1 && G.omega >= 4 && G.omega <= 25 && [0.1, 0.12, 0.25].includes(G.delay)));
ok('データ: 待ち時間の区分が銃の定義と合う（auto 0.1 / 単発の半自動 0.12 / ボルト・ポンプ 0.25）', guns.every((id) => AIM_RECOIL[id].delay === (ITEMS[id].modes.includes('auto') ? 0.1 : ITEMS[id].modes.some((m) => m === 'bolt' || m === 'pump') ? 0.25 : 0.12)));
ok('データ: 表に無い銃も既定値で動く', recoilOf({ _wid: 'w_new', modes: ['auto'] }).omega > 0);

// ---------------- 本物の player.js: FPS に依存しない ----------------
const FPS = [30, 60, 90, 120, 144];
{
  let worstPos = 0, worstEnd = 0, worstT = 0, worstRate = 0, where = '';
  for (const id of guns) {
    const d = mods.wstats({ id, mods: {} }), auto = d.modes.includes('auto');
    const shots = 20, mode = 'auto';
    const variable = () => { const j = rng(3); return () => 0.005 + j() * 0.03; };
    if (!auto) continue;
    const base = run({ id, shots, mode, fps: 60 });
    for (const c of [...FPS.map((fps) => ({ fps })), { dt: variable() }]) {
      const a = run({ id, shots, mode, ...c });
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
  for (const id of ['w_kr556', 'w_br762', 'w_mpx']) {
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
// ---------------- 前の分を持ち越さない（独立レビューの指摘） ----------------
/** 反動が続いているプレイヤーに、n 発を撃たせる。pull: 撃ち始めの狙いへ戻し続ける。戻り値: 撃ち始めから見た一番下と最後（度） */
function burst(S, n, { pull = false, fps = 60, rest = 0, ref = S.P.pitch } = {}) {
  const dt = 1 / fps, from = S.g.recoilLog.length; let low = 0, t = 0, i = 0;
  while (S.g.recoilLog.length < from + n || t < rest) {
    const firing = S.g.recoilLog.length < from + n; if (!firing) t += dt;
    const down = pull && (firing || S.P.sinceShot < 0.12) ? Math.max(0, S.P.pitch - ref) * (1 - Math.exp(-dt / 0.06)) : 0;
    S.step(dt, { fire: firing, press: firing && i++ === 0, down });
    low = Math.min(low, S.P.pitch - ref);
  }
  return low * DEG;
}
/** right 度を seconds 秒かけて振る */
function swipe(S, deg, seconds, fps) { const n = Math.max(1, Math.round(seconds * fps)); for (let i = 0; i < n; i++) S.step(1 / fps, { right: deg / DEG / n }); }
{
  let low = 0;
  for (const fps of FPS) {
    const S = setup({ id: 'w_kr556' });
    burst(S, 12, { fps }); swipe(S, 15, 0.12, fps);
    low = Math.min(low, burst(S, 20, { pull: true, fps, rest: 2 }));
  }
  ok('抑えず12発→横へ15度→20発抑える: 撃ち始めより下がらない（0.1度未満）', low > -0.1, `一番下 ${low.toFixed(3)}度`);
  let after = 0, during = 0;
  for (const fps of [30, 60, 144]) {
    const S = setup({ id: 'w_kr556' });
    for (let i = 0; i < 4; i++) burst(S, 12, { fps, rest: 1.5 });
    after = Math.min(after, burst(S, 20, { pull: true, fps, rest: 2 }));
    const Q = setup({ id: 'w_kr556' }), aim = Q.P.pitch;      // 戻り切る前に撃ち直す: 一番初めの狙いより下へは行かない
    for (let i = 0; i < 4; i++) burst(Q, 12, { fps, rest: 0.2 });
    const start = (Q.P.pitch - aim) * DEG, low = burst(Q, 20, { pull: true, fps, rest: 2 });
    during = Math.min(during, start + low, (Q.P.pitch - aim) * DEG);
  }
  ok('抑えず連射を繰り返した後（戻り終わり）に抑える: 下がらない', after > -0.1, `一番下 ${after.toFixed(3)}度`);
  ok('抑えず連射を繰り返した直後に抑える: 最初の狙いより下がらない', during > -0.1, `最初の狙いから一番下 ${during.toFixed(3)}度`);
}
// ---------------- 追うのと振るのを分ける ----------------
for (const fps of FPS) {
  const drop = (rate, swipeDeg = 0) => {      // 20発撃って1.5秒。戻って下がった量（度）
    const S = setup({ id: 'w_kr556' }), dt = 1 / fps; let i = 0, t = 0;
    while (t < 1.5) {
      const firing = S.g.recoilLog.length < 20; if (!firing) t += dt;
      S.step(dt, { fire: firing, press: firing && i++ === 0, right: rate / DEG * dt });
    }
    return S;
  };
  const still = drop(0).P.pitch;
  const diff = [20, 30, 60].map((r) => Math.abs(drop(r).P.pitch - still) * DEG);
  ok(`${fps}FPS: 20・30・60度/秒で追っても戻る`, diff.every((x) => x < 0.1), `止めた時との差 ${diff.map((x) => x.toFixed(3)).join(' / ')}度`);
  let fell = 0;
  for (const [deg, sec] of [[15, 0.12], [-15, 0.15], [15, 0]]) {
    const S = setup({ id: 'w_kr556' }); burst(S, 20, { fps }); swipe(S, deg, sec, fps);
    const p = S.P.pitch; for (let k = 0; k < fps * 1.5; k++) S.step(1 / fps); fell = Math.max(fell, (p - S.P.pitch) * DEG);
  }
  ok(`${fps}FPS: 素早い15度の振りで戻りが止まる`, fell < 0.05, `振った後の下がり ${fell.toFixed(3)}度`);
}
// ---------------- 単発だけの銃の連打 ----------------
// 改修前(186e8511)で、最速で引き直した時の8発目を撃つ瞬間の視点の高さ（度、乱数16通りの平均。散弾の散らばりは入れない）
const BEFORE = { w_px9: 0.75, w_mr762: 1.68, w_rv11: 2.09, w_sa12: 1.75, w_m1014: 1.62, w_m1a: 1.76, w_mk20: 1.30, w_deagle: 2.35, w_44carb: 1.26, w_raitei: 1.42, w_hakko: 1.72, w_hisame: 2.18 };
{
  /** period 秒ごと（0 = 撃てるようになり次第）に引き直して、8発目を撃つ時の視点の高さ（度） */
  const eighth = (id, fps, period = 0, seedN = 1) => {
    const S = setup({ id, seed: seedN }), dt = 1 / fps, at = []; let i = 0;
    S.g.fireBullet = (e, d, a, p, wd, first) => { if (first) at.push(S.P.pitch); };
    while (at.length < 8 && i < 2000) { const press = period ? i % Math.round(period * fps) === 0 : i === 0 || S.P.fireCd - dt <= 1e-9; S.step(dt, { fire: press, press }); i++; }
    return at[7] * DEG;
  };
  const mean16 = (id, fps) => { let sum = 0; for (let k = 1; k <= 16; k++) sum += eighth(id, fps, 0, k); return sum / 16; };
  const ids = Object.keys(BEFORE);
  ok('単発だけの半自動の銃を全部見ている', guns.filter((id) => AIM_RECOIL[id].delay === 0.12).join() === guns.filter((id) => id in BEFORE).join());
  let spread = 0;
  for (const id of ids) {
    const period = Math.ceil(60 / ITEMS[id].rpm * 6 - 1e-9) / 6;   // どの FPS でも同じ時刻に引ける間隔
    const h = FPS.map((f) => eighth(id, f, period)); spread = Math.max(spread, Math.max(...h) - Math.min(...h));
  }
  ok('単発連打（同じ間隔）: 30〜144FPSで8発目の高さが同じ', spread < 0.01, `差 最大 ${spread.toExponential(1)}度`);
  let worst = 0, where = '';
  for (const id of ids) {
    const h = FPS.map((f) => mean16(id, f));
    for (const x of h) if (x / BEFORE[id] > worst) { worst = x / BEFORE[id]; where = id; }
    process.stdout.write(`   ${id} 最速連打の8発目: 改修前 ${BEFORE[id].toFixed(2)}度 → ${FPS.map((f, k) => `${f}FPS ${h[k].toFixed(2)}`).join(' / ')}\n`);
  }
  ok('単発を最速で連打しても8発目は改修前の1.6倍以内', worst <= 1.6, `最大 ${worst.toFixed(2)}倍 ${where}`);
}
// ---------------- 連射できる銃を単発に切り替えた時 ----------------
{
  const dual = guns.filter((id) => ITEMS[id].modes.includes('auto') && ITEMS[id].modes.includes('semi'));
  /** 1発撃って、跳ねの 90% が戻るまでの秒数 */
  const back = (id, fps, o = {}) => {
    const a = run({ id, shots: 1, mode: 'semi', fps, tail: 2, ...o }), t0 = a.log[0].t;
    return (a.tr.find((x) => x[0] > t0 + 0.05 && x[1] <= a.peak - (a.peak - a.end[0]) * 0.9)?.[0] ?? 9) - t0;
  };
  let slow = 0, where = '', fpsGap = 0, high = 0;
  for (const id of dual) {
    const t = FPS.map((f) => back(id, f));
    if (Math.max(...t) > slow) { slow = Math.max(...t); where = id; }
    const period = 1 / 6, h = FPS.map((fps) => {
      const S = setup({ id, mode: 'semi' }); let i = 0;
      while (S.dirs.length < 8) { const press = i % Math.round(period * fps) === 0; S.step(1 / fps, { fire: press, press }); i++; }
      return S.dirs[7][0] * DEG;
    });
    fpsGap = Math.max(fpsGap, Math.max(...h) - Math.min(...h));
    const S = setup({ id, mode: 'semi' }); S.step(1 / 60, { fire: true, press: true }); high = Math.max(high, S.P.recoilWait);
  }
  ok(`単発に切り替えた ${dual.length} 丁: 1発の戻り（90%）が 0.25秒以内（直す前は FAL 0.51秒・MK17 0.48秒）`, slow <= 0.25, `最大 ${slow.toFixed(3)}秒 ${where}`);
  ok('単発に切り替えた銃: 戻り始めは 0.12秒', Math.abs(high - 0.12) < 1e-9, `${high}`);
  ok('単発に切り替えた銃の連打: 30〜144FPSで8発目の高さが同じ', fpsGap < 0.01, `差 最大 ${fpsGap.toExponential(1)}度`);
  const S = setup({ id: 'w_fal', mode: 'auto' }); S.step(1 / 60, { fire: true, press: true });
  ok('フルオートのままの FAL は連射用の戻り', Math.abs(S.P.recoilWait - recoverDelay(AIM_RECOIL.w_fal, ITEMS.w_fal.rpm, false)) < 1e-12 && S.P.recoilG.omega < 15, `omega ${S.P.recoilG.omega.toFixed(1)}`);
  const W = setup({ id: 'w_fal', mode: 'auto' }); W.g.wops = { fireMode: () => 'semi', blockMed: () => false, clampMode() {} }; W.step(1 / 60, { fire: true, press: true });
  ok('特殊作戦の「単発のみ」でも単発の戻り', Math.abs(W.P.recoilWait - 0.12) < 1e-9 && W.P.recoilG.omega > 25);
}
// ---------------- 固定の反動パターン ----------------
{
  const D = Math.PI / 180, noRnd = () => 0.5;
  ok(`パターン: 全${guns.length}丁がそろっている`, guns.every((id) => PATTERN[id]) && Object.keys(PATTERN).every((id) => ITEMS[id]), guns.filter((id) => !PATTERN[id]).join(' '));
  ok('パターン: 繰り返す部分は左右にほぼ均等（長い弾倉でも流れ続けない）・縦の平均は1', Object.values(PATTERN).every((p) => {
    const tail = p.ph.pts.slice(p.ph.loop); return Math.abs(tail.reduce((a, b) => a + b, 0) / tail.length) < 0.05 && Math.abs(p.pv.pts.reduce((a, b) => a + b, 0) / p.pv.pts.length - 1) < 0.02;
  }));
  let over = 0;
  for (const id of guns) {
    const n = ITEMS[id].modes.includes('auto') ? 20 : 5;
    for (const cap of [FIRST_CAP.single, FIRST_CAP.auto]) {
      const G = gunPattern(PATTERN[id], ITEMS[id].recoil * 0.0105, D, ITEMS[id].mag, n, cap); let x = 0, far = 0;
      for (let i = 0; i < n; i++) { x += shotKick(G, i, { v: 1, h: 1, first: 1 }, 1, noRnd).y; far = Math.max(far, Math.abs(x) / D); }
      over = Math.max(over, far - PATTERN[id].bend);
    }
  }
  ok('パターン: 横へ曲がる大きさは表の bend まで（0.5度以内）', over < 1e-9 && Object.values(PATTERN).every((p) => p.bend <= 0.5));
  // 本物の player.js: 乱数が違っても同じ形になる（覚えられる）
  const path = (seedN, fps = 60) => run({ id: 'w_br762', mode: 'auto', seed: seedN, fps }).log.map((s) => [s.p * DEG, s.y * DEG]);
  const many = Array.from({ length: 200 }, (_, k) => path(k + 1)), mean = many[0].map((_, i) => many.reduce((a, m) => a + m[i][1], 0) / many.length);
  ok('MK17: 横は右へ出てから左へ戻る（右は yaw の −）', mean.slice(1, 5).every((y) => y < -0.01) && mean.slice(8, 11).every((y) => y > 0.01), mean.slice(0, 11).map((y) => y.toFixed(2)).join(' '));
  ok('MK17: 初弾は2発目より強い', many.reduce((a, m) => a + m[0][0] - m[1][0], 0) / many.length > 0.05);
  const a = path(4, 30), b = path(4, 144);
  ok('パターン: 同じ乱数なら 30FPS と 144FPS で各発の縦・横が同じ', a.every((s, i) => Math.abs(s[0] - b[i][0]) < 1e-9 && Math.abs(s[1] - b[i][1]) < 1e-9));
  // 部品の効きは今までどおり（コントロールの縦・横の倍率がそのまま掛かる）
  const vg = Object.keys(ITEMS).find((k) => k === 'md_vgrip');
  const kick = (m) => { const S = setup({ id: 'w_kr556' }); S.w.mods = m; S.d = mods.wstats(S.w); S.step(1 / 60, { fire: true, press: true }); return { k: S.g.recoilLog[0], d: S.d }; };
  const bare = kick({}), grip = kick({ grip: { id: vg, uid: 2, count: 1 } });
  ok('部品: 縦・横の倍率がそのまま反動に掛かる', Math.abs(grip.k.p / bare.k.p - grip.d.recoilV / bare.d.recoilV) < 1e-9 && Math.abs(grip.k.y / bare.k.y - grip.d.recoilH / bare.d.recoilH) < 1e-9 && grip.d.recoilV < bare.d.recoilV, `縦 ${(grip.k.p / bare.k.p).toFixed(3)} 横 ${(grip.k.y / bare.k.y).toFixed(3)}`);
}
// ---------------- 縦の大きさ: 基準（反動値 × 0.0105 × 65% × 共通の倍率）との比 ----------------
/** 乱数を真ん中(0.5)に固定して撃ち、各発の縦を改修前の1発で割った列。部品を付ける時は parts。 */
function ratios(id, shots, { mode, parts = {}, gap = 0 } = {}) {
  const S = setup({ id, mode }); S.w.mods = parts; S.d = mods.wstats(S.w); S.w.loaded = shots;
  Math.random = () => 0.5;
  const ref = S.d.recoilV * 0.0105 * UNMODDED_V * 0.8 * (ITEMS[S.w.ammoType].recoil || 1), auto = (mode || S.d.modes[0]) === 'auto', dt = 1 / 60;
  let i = 0;
  while (S.g.recoilLog.length < shots && i < 60000) {
    const press = auto ? i === 0 : gap ? i % Math.round(gap * 60) === 0 : i === 0 || (S.P.fireCd - dt <= 1e-9 && S.P.pumpT < 0);
    S.step(dt, { fire: auto || press, press }); i++;
  }
  return S.g.recoilLog.map((s) => s.p / ref);
}
const sum = (a) => a.reduce((x, y) => x + y, 0);
{
  let single = 0, auto = 0, sw = '', aw = '';
  for (const id of guns) {
    const d = mods.wstats({ id, mods: {} });
    if (!d.modes.some((m) => m === 'bolt' || m === 'pump') && d.modes.includes('semi')) { const x = Math.max(...ratios(id, 3, { mode: 'semi', gap: 1 })); if (x > single) { single = x; sw = id; } }
    else if (!d.modes.includes('auto')) { const x = ratios(id, 1)[0]; if (x > single) { single = x; sw = id; } }
    if (d.modes.includes('auto')) { const x = ratios(id, 1, { mode: 'auto' })[0]; if (x > auto) { auto = x; aw = id; } }
  }
  ok('間を空けた単発の1発の縦は基準の1.10倍以下', single <= 1.1 + 1e-9, `最大 ${single.toFixed(3)}倍 ${sw}`);
  ok('フルオートの初弾は基準の1.15倍以下', auto <= 1.15 + 1e-9, `最大 ${auto.toFixed(3)}倍 ${aw}`);
}
{
  // 弾倉を撃ち切る（素の弾倉と、弾数が増える部品の全部）
  const magParts = Object.keys(ITEMS).filter((k) => ITEMS[k].slot === 'mag' && ITEMS[k].magAdd && !ITEMS[k].retired);
  let all = 0, twenty = 0, where = '', w20 = '', n = 0; const sizes = new Set();
  for (const id of guns.filter((id) => ITEMS[id].modes.includes('auto'))) {
    const bare = mods.wstats({ id, mods: {} }).mag;
    const builds = [{}, ...magParts.map((k) => ({ mag: { id: k, uid: 2, count: 1 } })).filter((m) => mods.modFits(id, m.mag.id) && mods.wstats({ id, mods: m }).mag !== bare)];
    for (const parts of builds) {
      const mag = mods.wstats({ id, mods: parts }).mag, r = ratios(id, mag, { mode: 'auto', parts }); sizes.add(mag); n++;
      const e = Math.abs(sum(r) / mag - 1); if (r.length !== mag || e > all) { all = r.length === mag ? e : 9; where = `${id} ${mag}発`; }
      if (mag >= 20) { const e2 = Math.abs(sum(r.slice(0, 20)) / 20 - 1); if (e2 > twenty) { twenty = e2; w20 = `${id} ${mag}発弾倉`; } }
    }
  }
  ok(`フルオートで弾倉を撃ち切った縦の合計は基準の±3%（${n}通り、${[...sizes].sort((a, b) => a - b).join('/')}発）`, all <= 0.03 && [20, 30, 45, 100].every((x) => sizes.has(x)), `最大 ${(all * 100).toFixed(2)}% ${where}`);
  ok('フルオートの最初の20発の縦の合計も基準の±3%', twenty <= 0.03, `最大 ${(twenty * 100).toFixed(2)}% ${w20}`);
  let short = 0, w5 = '';
  for (const id of guns.filter((id) => ITEMS[id].modes.includes('auto'))) { const x = sum(ratios(id, 5, { mode: 'auto' })) / 5; if (x > short) { short = x; w5 = id; } }
  ok('フルオートの5発の短い連射は基準の1.15倍以下', short <= 1.15, `最大 ${short.toFixed(3)}倍 ${w5}`);
}
// ---------------- 単発を秒3発・秒6発で撃つ ----------------
// 改修前(186e8511)の8発目を撃つ瞬間の視点の高さ（度、60FPS、乱数16通りの平均）。撃つ間隔より遅い銃だけ。
const BEFORE_RATE = {"w_px9": {"3": 0.755, "6": 0.755}, "w_vk5": {"3": 0.629, "6": 0.629}, "w_kr556": {"3": 0.965, "6": 0.965}, "w_mr762": {"3": 1.677}, "w_rx9": {"3": 0.713, "6": 0.713}, "w_br762": {"3": 1.635, "6": 1.635}, "w_m7": {"3": 1.048, "6": 1.048}, "w_sa12": {"3": 1.751}, "w_vector": {"3": 0.461, "6": 0.461}, "w_mpx": {"3": 0.419, "6": 0.419}, "w_g36c": {"3": 1.006, "6": 1.006}, "w_hk416": {"3": 0.713, "6": 0.713}, "w_m1014": {"3": 1.619}, "w_usas": {"3": 1.334, "6": 1.334}, "w_m1a": {"3": 1.761}, "w_fal": {"3": 1.761, "6": 1.761}, "w_mk20": {"3": 1.3, "6": 1.3}, "w_deagle": {"3": 2.348}, "w_44carb": {"3": 1.258, "6": 1.258}, "w_raitei": {"3": 1.424}, "w_kb": {"3": 0.377, "6": 0.377}, "w_rasetsu": {"3": 1.042, "6": 1.042}, "w_yoiyami": {"3": 0.319, "6": 0.319}, "w_kongo": {"3": 1.501}, "w_oboro": {"3": 0.403, "6": 0.403}};
for (const rate of [3, 6]) {
  let worst = 0, where = '', seen = 0;
  for (const id of guns.filter((g) => ITEMS[g].modes.includes('semi') && 60 / ITEMS[g].rpm <= 1 / rate)) {
    let total = 0;
    for (let k = 1; k <= 16; k++) {
      const S = setup({ id, seed: k, mode: 'semi' }), at = []; let i = 0;
      S.g.fireBullet = (e, d, a, p, wd, first) => { if (first) at.push(S.P.pitch); };
      while (at.length < 8 && i < 2000) { const press = i % (60 / rate) === 0; S.step(1 / 60, { fire: press, press }); i++; }
      total += at[7] * DEG;
    }
    const x = total / 16 / BEFORE_RATE[id][rate]; seen++;
    if (!(x <= worst)) { worst = x; where = id; }
  }
  ok(`単発を秒${rate}発: 8発目は改修前の1.6倍以内（${seen}丁）`, worst <= 1.6, `最大 ${worst.toFixed(2)}倍 ${where}`);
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
// ---------------- 部品の軽減・移動中のばらけ・改造画面の予想図 ----------------
{
  ok('改造なしの縦は改修前の65%', UNMODDED_V === 0.65);
  const plain = (id) => Object.entries(ITEMS).filter(([, d]) => d.type === 'mod' && !mods.isSignature(d) && mods.modFits(id, d) && d.slot !== 'sight');
  let low = 9, where = '';
  for (const id of guns) {
    const m = {};
    for (const [k, d] of plain(id)) { const v = partRecoil(k, d)[0]; if (v < 1 && (!m[d.slot] || v < partRecoil(m[d.slot].id, ITEMS[m[d.slot].id])[0])) m[d.slot] = { id: k }; }
    const s = mods.wstats({ id, mods: m }), x = s.recoilV / ITEMS[id].recoil / (rarityOf(ITEMS[id]) === 5 ? PART_FLOOR.red : PART_FLOOR.other);
    if (x < low) { low = x; where = id; }
  }
  ok('部品: 通常部品だけでは下限（赤25%・他30%）を割らない', low >= 1 - 1e-9, `最小は下限の${low.toFixed(2)}倍 ${where}`);
  ok('部品: 安いマズルブレーキは弱め（25%減 → 6%減）', Math.abs(mods.wstats({ id: 'w_kr556', mods: { muzzle: { id: 'md_brake' } } }).recoilV / ITEMS.w_kr556.recoil - 0.938) < 1e-9);
  for (const id of ['w_m7', 'w_mrad']) {
    const m = Object.fromEntries(Object.entries(ITEMS).filter(([, d]) => d.type === 'mod' && mods.isSignature(d) && d.only.includes(id)).map(([k, d]) => [d.slot, { id: k }]));
    const x = mods.wstats({ id, mods: m }).recoilV / ITEMS[id].recoil;
    ok(`専用一式 ${id}: 縦は改造なしの13%以下のまま`, x <= 0.13, `${(x * 100).toFixed(1)}%`);
  }
  ok(`移動: 全${guns.length}丁に値がある`, guns.every((id) => MOVE[id] >= 1));
  const Q = setup({ id: 'w_kr556' }), spread = (ads, speed) => { Q.P.adsK = ads; Q.P.vel.x = speed; return Q.P.spreadNow(); };
  ok('移動: 腰だめは銃ごとの倍率', Math.abs(spread(0, 3) / spread(0, 0) - MOVE.w_kr556) < 1e-9);
  ok('移動: 覗いて止まればばらけ 0、歩くと少し散る', spread(1, 0) === 0 && Math.abs(spread(1, 3) - (MOVE.w_kr556 - 1) * MOVE_ADS) < 1e-9, `${(spread(1, 3) * 1000).toFixed(2)}mrad`);
  let worst = 0;
  for (const id of guns) {
    const S = setup({ id }); S.w.loaded = 5; Math.random = () => 0.5;
    const d = S.d, auto = d.modes[0] === 'auto';
    for (let i = 0; i < 3000 && S.g.recoilLog.length < 5; i++) { const press = auto ? i === 0 : i === 0 || (S.P.fireCd - 1 / 60 <= 1e-9 && S.P.pumpT < 0); S.step(1 / 60, { fire: auto || press, press }); }
    if (!auto) continue;   // 単発は間で戻るので、n が毎回 0 になる
    const path = gunPath(d, ITEMS[id], patternOf(id), !d.modes.includes('auto'), false);
    const pre = previewPath(path, partMul(d, ITEMS[id]), 0.8 * (ITEMS[S.w.ammoType].recoil || 1), 5);
    let p = 0; S.g.recoilLog.forEach((k, i) => { p += k.p; worst = Math.max(worst, Math.abs(p - pre[i][0]) * DEG); });
  }
  ok('予想図: 連射の各発の縦が実際の反動と一致（乱数を平均にした時）', worst < 0.001, `差 最大 ${worst.toExponential(1)}度`);
}
// ---------------- 感度と見た目の設定 ----------------
{
  const { prefs, lookMul, resetLook, PREF_DEFAULTS } = await import('../../src/settings.js');
  ok('設定の初期値: 画面揺れは半分、感度の倍率はすべて1', prefs.fxShake === 0.5 && [lookMul(0), lookMul(1, 4, true), lookMul(0.5, 8)].every((m) => m.x === 1 && m.y === 1));
  const kicks = () => { const S = setup({ id: 'w_fal' }); for (let i = 0; i < 40; i++) S.step(1 / 60, { fire: true, press: i === 0 }); return JSON.stringify(S.g.recoilLog.map((k) => [k.p, k.y])) + S.P.pitch; };
  const base = kicks();
  Object.assign(prefs, { fxShake: 0, fxKick: 0, fxSway: 0, fxShot: 'lite' });
  ok('見た目の設定を変えても反動と視点は同じ', kicks() === base);
  Object.assign(prefs, { hipSens: 0.5, adsSens: 0.8, zoomSens4: 0.5, fireSens: 0.6, sensX: 1.2, sensY: 0.7 });
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  ok('感度: 腰だめ・ADS・倍率別・射撃中・縦横が掛かる', near(lookMul(0, 4).x, 0.6) && near(lookMul(1, 1.25).x, 0.96) && near(lookMul(1, 4).x, 0.48) && near(lookMul(1, 4, true).y, 0.168), JSON.stringify(lookMul(1, 4, true)));
  resetLook();
  ok('初期化で全部戻る', ['fxShake', 'fxKick', 'fxSway', 'fxShot', 'hipSens', 'adsSens', 'zoomSens4', 'fireSens', 'sensX', 'sensY'].every((k) => prefs[k] === PREF_DEFAULTS[k]));
}
(await import('./master.mjs')).default(ok);
process.stdout.write(bad ? `失敗 ${bad} 件\n` : '全部通った\n');
process.exit(bad ? 1 : 0);
