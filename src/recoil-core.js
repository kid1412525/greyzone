// 反動の計算だけ（three も DOM も使わない）。角度の単位は呼ぶ側しだい（ゲームはラジアン）、時間は秒。
// AimRecoil: 反動で視点が上がり、手で抑えた分を差し引いた残りだけが滑らかに戻る。どの FPS でも同じ結果になる。
// gunPattern / shotKick: 銃ごとの固定パターン（7割）＋乱数（3割）。weaponMul の MASTER は未使用（MASTER CUSTOM の公開まで）。

const RISE = 0.014;        // 1発の跳ねが視点に乗る時定数（0.05秒で97%）
// 「別の敵へ振った」: 速い動き（SWING_SPEED 度/秒より上）が、向きつきの合計で SWING_ANGLE 度を超えた時。
// 動く敵を追う速さ（60度/秒くらいまで）や、小刻みな往復では当たらない。
const SPEED_T = 0.05, SWING_SPEED = 75, SWING_ANGLE = 6;

export class AimRecoil {
  /** deg: 呼ぶ側の単位での1度（ゲームはラジアン） */
  constructor(deg = Math.PI / 180) { this.deg = deg; this.reset(); }
  reset() { this.pend = [0, 0]; this.out = [0, 0]; this.ret = [0, 0]; this.vel = [0, 0]; this.fast = [0, 0]; this.swing = [0, 0]; this.since = 9; this.n = 0; this.settling = false; }
  /** 戻りを終える。まだ視点に乗っていない跳ね(pend)の他は、何も持ち越さない（次の連射で前の分まで引かないように） */
  _drop() { for (let i = 0; i < 2; i++) { this.ret[i] = this.vel[i] = 0; this.out[i] = -this.pend[i]; } }
  /** dt 秒の間に moved だけ自分で動いた。速さと、速く動いた量の両方で「振った」を見る（どの FPS でも同じ） */
  _flicked(dt, moved) {
    const keep = Math.exp(-dt / SPEED_T), k = (SPEED_T / dt) * (1 - keep);
    for (let i = 0; i < 2; i++) this.fast[i] = this.fast[i] * keep + moved[i] * k;
    const quick = Math.hypot(...this.fast) / SPEED_T > SWING_SPEED * this.deg;
    for (let i = 0; i < 2; i++) this.swing[i] = quick ? this.swing[i] + moved[i] : 0;
    return Math.hypot(...this.swing) > SWING_ANGLE * this.deg;
  }
  /** 撃った瞬間。k: [縦, 横]。G: { ret: 自動で戻る割合 } */
  shot(k, G) {
    if (this.settling) for (let i = 0; i < 2; i++) this.out[i] = this.ret[i] - this.pend[i];   // 戻りの途中で撃ち直した: 戻さないと決まった分は持ち越さない
    this.settling = false;
    for (let i = 0; i < 2; i++) { this.pend[i] += k[i]; this.ret[i] += k[i] * G.ret; this.vel[i] = 0; }
    this.since = 0; this.n++;
  }
  /** 戻す量は、残っている反動より多くしない */
  _clip(i, to) {
    const x = this.ret[i];
    this.vel[i] = x && to / x > 0 ? this.vel[i] * to / x : 0;   // 速さも同じ割合で減らす（行き過ぎない）
    this.ret[i] = to;
  }
  /**
   * dt 秒進める。mouse: [縦, 横] プレイヤーが動かした角度。frame: その mouse が動いた時間（フレームの長さ。
   * 発射で区切った途中の呼び出しは mouse なし・frame なし）。G: { omega }。戻り値: 視点に足す角度
   */
  step(dt, mouse, G, delay, frame = 0) {
    const add = [0, 0], free = [0, 0], risen = 1 - Math.exp(-dt / RISE), t0 = this.since;
    for (let i = 0; i < 2; i++) {
      const rise = this.pend[i] * risen; this.pend[i] -= rise; this.out[i] += rise; add[i] += rise;
      free[i] = mouse[i];
      const m = mouse[i], total = this.out[i] + this.pend[i], s = Math.sign(total);
      if (m * s < 0) {                          // 反動と逆へ動かした: その分は、もう戻さない
        const c = Math.min(Math.abs(m), Math.abs(total));
        this.out[i] -= s * c; free[i] = m + s * c;
      } else if (m && t0 > delay) {             // 戻っている途中に逆らった: 本人の操作を優先
        this._clip(i, this.ret[i] - Math.sign(this.ret[i]) * Math.min(Math.abs(m), Math.abs(this.ret[i])));
      }
      const lim = this.out[i] + this.pend[i], r = this.ret[i];
      // 減らすだけ。一度 0 になった戻り（振った・逆らった・抑えきった）は、埋め戻さない
      if (r && (Math.sign(r) !== Math.sign(lim) || Math.abs(r) > Math.abs(lim))) this._clip(i, Math.sign(r) === Math.sign(lim) ? lim : 0);
    }
    if (frame > 0 && this._flicked(frame, free)) this._drop();      // 抑える動き以外で大きく速く動いた
    this.since = t0 + dt;
    const h = this.since - Math.max(t0, delay);   // 待ち時間がフレームの途中で終わっても正確に
    if (this.since > delay) {
      this.n = 0;
      for (let i = 0; i < 2; i++) {               // 臨界減衰ばねの厳密解: 静かに動き出し、静かに止まる
        const w = G.omega, x = this.ret[i], v = this.vel[i], e = Math.exp(-w * h), q = v + w * x, nx = (x + q * h) * e;
        this.vel[i] = (v - w * q * h) * e; this.ret[i] = nx;
        const d = nx - x; this.out[i] += d; add[i] += d;
      }
      const end = 0.001 * this.deg;
      if ([0, 1].every((i) => Math.abs(this.ret[i]) < end && Math.abs(this.vel[i]) < end * 20 && Math.abs(this.pend[i]) < end)) this._drop();   // 戻り終わり
    } else this.vel[0] = this.vel[1] = 0;
    this.settling = this.since > delay;
    return add;
  }
}

/** 戻り始めるまでの時間: 連射中は撃つ間隔より必ず長い。単発で撃つ時は固定の短い時間（連射できる銃の単発も 0.12 秒） */
export const recoverDelay = (G, rpm, single) => (single ? Math.max(G.delay, 0.12) : Math.max(G.delay, 1.25 * 60 / rpm));
/** 単発で撃つ半自動: 最速で連打しても、次の弾までに大半が戻る速さにする（待ちの後に残る時間で決め、45 まで） */
export const recoverOmega = (omega, rpm, delay, tap) => (tap ? Math.max(omega, Math.min(2.7 / Math.max(0.001, 60 / rpm - delay), 45)) : omega);

const envAt = (G, n, first) => (n === 0 ? G.first * first : n < G.ramp ? 1 + (G.peak - 1) * n / G.ramp : G.sustain + (G.peak - G.sustain) * Math.exp(-(n - G.ramp) / 4));

/** 1発目の縦の上限（改修前の1発の平均との比）: 単発で撃つ時 / フルオート */
export const FIRST_CAP = { single: 1.1, auto: 1.15 };
/**
 * 表の値（recoil-data.js の PATTERN）を、1発の角度まで直す。v: この銃の1発の縦（呼ぶ側の単位）, deg: その単位での1度,
 * mag: 弾倉の弾数, shots: 横の曲がりを測る発数, cap: 1発目の上限。
 * 弾倉を撃ち切った時の縦の合計は v × mag のまま（初弾を上限で決めて、残りの発で合わせる）。
 */
export function gunPattern(raw, v, deg, mag, shots, cap) {
  const w = (n) => 0.7 * at(raw.pv, n) + 0.3, first = Math.min(raw.first, cap / w(0));
  let sum = 0, x = 0, far = 0;
  for (let n = 1; n < mag; n++) sum += envAt(raw, n, 1) * w(n);
  const k = sum ? (mag - first * w(0)) / sum : 1;
  for (let n = 0; n < shots; n++) { x += 0.7 * (n ? envAt(raw, n, 1) : first / k) * at(raw.ph, n); far = Math.max(far, Math.abs(x)); }
  const side = far ? raw.bend / (far * raw.h) : 0;
  return { ...raw, first: first / k, v: v * k, h: raw.h * deg, ph: { loop: raw.ph.loop, pts: raw.ph.pts.map((p) => p * side) } };
}

/** 改造なしの縦反動は、元の反動値の65%から始める（部品の軽減を弱めた分の釣り合い。横は PATTERN の値のまま） */
export const UNMODDED_V = 0.65;
/** wstats の銃の1発ぶんのデータ（ラジアン）。def: 素の定義, raw: PATTERN の行, cycled: auto を持たない銃, single: 単発で撃っている */
export function gunPath(d, def, raw, cycled, single) {
  const base = def?.recoil || d.recoil;
  return gunPattern(raw, base * 0.0105 * UNMODDED_V, Math.PI / 180, d.master ? def.mag : d.mag, cycled ? 5 : 20, single ? FIRST_CAP.single : FIRST_CAP.auto);
}
/** 部品（wstats）の縦・横の効き。素の定義との比 */
export function partMul(d, def) {
  const base = def?.recoil || d.recoil;
  return { v: (d.recoilV ?? d.recoil) / base, h: (d.recoilH ?? d.recoil) / base, first: 1 };
}
/** 手で抑えない時の n 発の通り道（乱数は平均）: 撃ち始めからの [縦, 横] の累計。横は右が＋ */
export function previewPath(G, W, C, n) {
  const out = []; let p = 0, y = 0;
  for (let k = 0; k < n; k++) { const q = shotKick(G, k, W, C, () => 0.5); p += q.p; y += q.y; out.push([p, y]); }
  return out;
}

/** 1発の反動。G: 銃のデータ, n: 連射の何発目か(0始まり), W: 武器側の倍率, C: 共通の倍率, rnd: 乱数 */
export function shotKick(G, n, W, C, rnd) {
  const r0 = rnd() * 2 - 1, r1 = rnd() * 2 - 1;   // 毎発かならず2個引く（構成が違っても並びが揃う）
  const env = envAt(G, n, W.first);
  return { p: G.v * W.v * C * env * (0.7 * at(G.pv, n) + 0.3 * (1 + r0)), y: G.h * W.h * C * env * (0.7 * at(G.ph, n) + 0.3 * r1) };
}
/** 折れ線の表。最後まで行ったら loop から繰り返す */
function at(T, n) { const L = T.pts.length; return T.pts[n < L ? n : T.loop + (n - T.loop) % (L - T.loop)]; }
/** 武器側の倍率。MASTER CUSTOM は部品の掛け算を捨てて 0.10 に置き換える */
export function weaponMul(parts, master, floor = 0.3) {
  if (master) return { v: 0.1, h: 0.1, first: 1 };
  const w = { v: 1, h: 1, first: 1 };
  for (const m of parts) { w.v *= m.v ?? 1; w.h *= m.h ?? 1; w.first *= m.first ?? 1; }
  w.v = Math.max(floor, w.v); w.h = Math.max(floor, w.h);
  return w;
}
