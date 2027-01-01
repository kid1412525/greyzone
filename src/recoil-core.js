// 反動の計算だけ（three も DOM も使わない）。角度の単位は呼ぶ側しだい（ゲームはラジアン）、時間は秒。
// AimRecoil: 反動で視点が上がり、手で抑えた分を差し引いた残りだけが滑らかに戻る。どの FPS でも同じ結果になる。
// shotKick / weaponMul: 固有パターンと部品の倍率（段階2から使う。今のゲームはまだ呼ばない）。

const RISE = 0.014;        // 1発の跳ねが視点に乗る時定数（0.05秒で97%）
const FLICK_T = 0.12;      // この短い間に大きく振ったかを見る
export const FLICK = 3 * Math.PI / 180;   // これ以上振ったら、戻りをやめる

export class AimRecoil {
  /** flick: 「大きく振った」とみなす角度（ゲームはラジアン） */
  constructor(flick = FLICK) { this.flickAt = flick; this.reset(); }
  reset() { this.pend = [0, 0]; this.out = [0, 0]; this.ret = [0, 0]; this.vel = [0, 0]; this.since = 9; this.n = 0; this.flick = 0; }
  /** 撃った瞬間。k: [縦, 横]。G: { ret: 自動で戻る割合 } */
  shot(k, G) {
    for (let i = 0; i < 2; i++) { this.pend[i] += k[i]; this.ret[i] += k[i] * G.ret; this.vel[i] = 0; }
    this.since = 0; this.n++;
  }
  /** 戻す量は、残っている反動より多くしない */
  _clip(i, to) {
    const x = this.ret[i];
    this.vel[i] = x && to / x > 0 ? this.vel[i] * to / x : 0;   // 速さも同じ割合で減らす（行き過ぎない）
    this.ret[i] = to;
  }
  /** dt 秒進める。mouse: [縦, 横] この間にプレイヤーが動かした角度。G: { omega }。戻り値: 視点に足す角度 */
  step(dt, mouse, G, delay) {
    const add = [0, 0], risen = 1 - Math.exp(-dt / RISE), t0 = this.since;
    this.flick *= Math.exp(-dt / FLICK_T);
    for (let i = 0; i < 2; i++) {
      const rise = this.pend[i] * risen; this.pend[i] -= rise; this.out[i] += rise; add[i] += rise;
      let free = mouse[i];
      const m = mouse[i], total = this.out[i] + this.pend[i], s = Math.sign(total);
      if (m * s < 0) {                          // 反動と逆へ動かした: その分は、もう戻さない
        const c = Math.min(Math.abs(m), Math.abs(total));
        this.out[i] -= s * c; free = m + s * c;
      } else if (m && t0 > delay) {             // 戻っている途中に逆らった: 本人の操作を優先
        this._clip(i, this.ret[i] - Math.sign(this.ret[i]) * Math.min(Math.abs(m), Math.abs(this.ret[i])));
      }
      this.flick += Math.abs(free);             // 抑える動き以外の量
      const lim = this.out[i] + this.pend[i], r = this.ret[i];
      // 減らすだけ。一度 0 になった戻り（振った・逆らった・抑えきった）は、埋め戻さない
      if (r && (Math.sign(r) !== Math.sign(lim) || Math.abs(r) > Math.abs(lim))) this._clip(i, Math.sign(r) === Math.sign(lim) ? lim : 0);
    }
    if (this.flick > this.flickAt) { this.ret[0] = this.ret[1] = this.vel[0] = this.vel[1] = 0; }   // 別の敵へ振った
    this.since = t0 + dt;
    const h = this.since - Math.max(t0, delay);   // 待ち時間がフレームの途中で終わっても正確に
    if (this.since > delay) {
      this.n = 0;
      for (let i = 0; i < 2; i++) {               // 臨界減衰ばねの厳密解: 静かに動き出し、静かに止まる
        const w = G.omega, x = this.ret[i], v = this.vel[i], e = Math.exp(-w * h), q = v + w * x, nx = (x + q * h) * e;
        this.vel[i] = (v - w * q * h) * e; this.ret[i] = nx;
        const d = nx - x; this.out[i] += d; add[i] += d;
      }
    } else this.vel[0] = this.vel[1] = 0;
    return add;
  }
}

/** 戻り始めるまでの時間: 連射できる銃は撃つ間隔より必ず長い。ボルト・ポンプは固定 */
export const recoverDelay = (G, rpm, manual) => (manual ? G.delay : Math.max(G.delay, 1.25 * 60 / rpm));

/** 1発の反動（段階2）。G: 銃のデータ, n: 連射の何発目か(0始まり), W: 武器側の倍率, C: 共通の倍率, rnd: 乱数 */
export function shotKick(G, n, W, C, rnd) {
  const r0 = rnd() * 2 - 1, r1 = rnd() * 2 - 1;   // 毎発かならず2個引く（構成が違っても並びが揃う）
  const env = n === 0 ? G.first * W.first : n < G.ramp ? 1 + (G.peak - 1) * n / G.ramp : G.sustain + (G.peak - G.sustain) * Math.exp(-(n - G.ramp) / 4);
  return { p: G.v * W.v * C * env * (0.7 * at(G.pv, n) + 0.3 * (1 + r0)), y: G.h * W.h * C * env * (0.7 * at(G.ph, n) + 0.3 * r1) };
}
/** 折れ線の表。最後まで行ったら loop から繰り返す */
function at(T, n) { const L = T.pts.length; return T.pts[n < L ? n : T.loop + (n - T.loop) % (L - T.loop)]; }
/** 武器側の倍率（段階2）。MASTER CUSTOM は部品の掛け算を捨てて 0.10 に置き換える */
export function weaponMul(parts, master, floor = 0.3) {
  if (master) return { v: 0.1, h: 0.1, first: 1 };
  const w = { v: 1, h: 1, first: 1 };
  for (const m of parts) { w.v *= m.v ?? 1; w.h *= m.h ?? 1; w.first *= m.first ?? 1; }
  w.v = Math.max(floor, w.v); w.h = Math.max(floor, w.h);
  return w;
}
