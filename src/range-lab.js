// ============================================================
// GREYZONE — 射撃場の計測パネル: 着弾の履歴・反動グラフ（縦／横、カスタム前との比較）・制御の点数・DPS / TTK。
// 記録はメモリの中だけ。プロフィールにもセーブにも何も書かない。
// ============================================================
const DEG = 180 / Math.PI, W = 248, H = 132;
const BURST_GAP = 0.5;      // これ以上あいたら次の連射
const FIGHT_GAP = 2;        // 同じ標的でもこれ以上あいたら DPS は数え直す

export const newStats = () => ({ hits: [], burst: null, prev: null, best: {}, fight: null, last: null });

/** 連射の点: kick = 反動だけの形（度）, aim = 実際の照準の動き（度）。右と上が＋。 */
export function addShot(S, { p, y, t, n }, aim, sig) {
  let b = S.burst;
  if (!b || n === 0 || t - b.t > BURST_GAP || b.sig !== sig) {
    if (b && b.sig !== sig && b.gun === sig.split('|')[0] && b.kick.length > 2) S.prev = b;     // 同じ銃でカスタムを変えた → 前の構成として残す
    else if (b && b.gun !== sig.split('|')[0]) S.prev = null;
    b = S.burst = { sig, gun: sig.split('|')[0], t, y0: aim.yaw, p0: aim.pitch, sum: [0, 0], kick: [], aim: [] };
  }
  b.t = t;
  b.aim.push([(b.y0 - aim.yaw) * DEG, (aim.pitch - b.p0) * DEG]);
  b.kick.push([b.sum[0] * DEG, b.sum[1] * DEG]);
  b.sum[0] -= y; b.sum[1] += p;
  if (b.aim.length >= 5) { const s = control(b); if (s.score > (S.best[b.gun] || 0) || S.best[b.gun] == null) S.best[b.gun] = s.score; }
}
/** 反動制御: 撃ち始めの照準からのずれ（二乗平均、度）と点数 */
export function control(b) {
  const rms = Math.sqrt(b.aim.reduce((a, [x, y]) => a + x * x + y * y, 0) / Math.max(1, b.aim.length));
  return { rms, score: Math.max(0, Math.round(100 - rms * 25)) };
}
export const spanOf = (pts) => ({ v: Math.max(0, ...pts.map((q) => Math.abs(q[1]))), h: Math.max(0, ...pts.map((q) => Math.abs(q[0]))) });

export function addHit(S, h) {
  S.hits.push(h);
  if (S.hits.length > 200) S.hits.shift();
}
/** 人型標的への 1 発: その標的との交戦の DPS と、倒した時の TTK */
export function addDamage(S, target, dmg, t, killed) {
  let f = S.fight;
  if (!f || f.target !== target || f.dead || t - f.end > FIGHT_GAP) f = S.fight = { target, start: t, end: t, total: 0, first: 0, n: 0, dead: false };
  if (!f.n) f.first = dmg;
  f.n++; f.total += dmg; f.end = t;
  if (killed) { f.dead = true; S.last = { ttk: f.end - f.start, n: f.n }; }
}
/** DPS は最初の 1 発を「時間 0」に置き、残りを経過時間で割る（連射速度どおりの値になる） */
export const dpsOf = (f) => (f && f.n > 1 && f.end > f.start ? (f.total - f.first) / (f.end - f.start) : null);

export function lines(S, hp) {
  const b = S.burst, f = S.fight, dps = dpsOf(f), rows = [];
  rows.push(['DPS', dps == null ? '—' : `${hp(dps)}`], ['TTK', S.last ? `${S.last.ttk.toFixed(2)}秒（${S.last.n}発）` : '—']);
  if (b) {
    const s = spanOf(b.kick), a = spanOf(b.aim), c = control(b);
    rows.push(['反動 縦/横', `${s.v.toFixed(1)}° / ${s.h.toFixed(1)}°`], ['照準のずれ 縦/横', `${a.v.toFixed(1)}° / ${a.h.toFixed(1)}°`],
      ['制御', b.aim.length < 5 ? '5発以上で採点' : `${c.score}点（最高 ${S.best[b.gun] ?? c.score}）`]);
    if (S.prev) { const q = spanOf(S.prev.kick.slice(0, b.kick.length)); rows.push(['前の構成 縦/横', `${q.v.toFixed(1)}° / ${q.h.toFixed(1)}°`]); }
  }
  return rows;
}

// ---------------- 描画
function path(c, pts, ox, oy, k, color, dash = []) {
  if (!pts.length) return;
  c.strokeStyle = c.fillStyle = color; c.lineWidth = 1.5; c.setLineDash(dash);
  c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](ox + x * k, oy - y * k)); c.stroke(); c.setLineDash([]);
  if (!dash.length) for (const [x, y] of pts) c.fillRect(ox + x * k - 1.5, oy - y * k - 1.5, 3, 3);
}
export function drawRecoil(c, S) {
  c.clearRect(0, 0, W, H);
  const b = S.burst, all = [...(b?.kick || []), ...(b?.aim || []), ...(S.prev?.kick || [])];
  const mx = Math.max(1, ...all.map((q) => Math.abs(q[0]))), up = Math.max(1, ...all.map((q) => q[1])), dn = Math.max(0.5, ...all.map((q) => -q[1]));
  const k = Math.min((W / 2 - 8) / mx, (H - 16) / (up + dn)), ox = W / 2, oy = H - 8 - dn * k;
  c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(ox, 0, 1, H); c.fillRect(0, oy, W, 1);
  c.font = '10px sans-serif'; c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillText(`全幅 ${(W / k).toFixed(1)}°`, 4, 11);
  if (S.prev) path(c, S.prev.kick, ox, oy, k, '#9a9a9a', [4, 3]);
  if (b) { path(c, b.kick, ox, oy, k, '#ffb040'); path(c, b.aim, ox, oy, k, '#5fd0ff'); }
}
/** 着弾図: 標的の中心からのずれ（m）。新しいものほど濃い。 */
export function drawHits(c, S) {
  c.clearRect(0, 0, W, H);
  const list = S.hits.slice(-60), last = list[list.length - 1];
  const half = Math.max(0.25, ...list.map((h) => Math.max(Math.abs(h.x) * H / W, Math.abs(h.y))));
  const k = (H / 2 - 6) / half, ox = W / 2, oy = H / 2;
  c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(ox, 0, 1, H); c.fillRect(0, oy, W, 1);
  c.strokeStyle = 'rgba(255,255,255,0.22)';
  for (const r of [0.1, 0.2]) { c.beginPath(); c.arc(ox, oy, r * k, 0, Math.PI * 2); c.stroke(); }
  list.forEach((h, i) => {
    c.fillStyle = h === last ? '#ff5040' : `rgba(255,210,122,${(0.25 + 0.75 * (i + 1) / list.length).toFixed(2)})`;
    c.beginPath(); c.arc(ox + h.x * k, oy - h.y * k, h === last ? 3.2 : 2.2, 0, Math.PI * 2); c.fill();
  });
  c.font = '10px sans-serif'; c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillText('輪 10cm / 20cm', 4, 11);
}

export class LabPanel {
  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'gz-rg-lab';
    this.el.innerHTML = `<div class="gz-rg-sep">着弾の履歴 IMPACTS</div><canvas width="${W}" height="${H}"></canvas><ol></ol>
      <div class="gz-rg-sep">反動グラフ RECOIL <i style="color:#ffb040">反動</i> <i style="color:#5fd0ff">照準</i> <i style="color:#9a9a9a">前の構成</i></div><canvas width="${W}" height="${H}"></canvas><div></div>`;
    [this.cHit, this.cRec] = this.el.querySelectorAll('canvas');
    this.list = this.el.querySelector('ol'); this.rows = this.el.lastElementChild;
    document.body.appendChild(this.el);
  }
  render(S, hp) {
    drawHits(this.cHit.getContext('2d'), S); drawRecoil(this.cRec.getContext('2d'), S);
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const recent = S.hits.slice(-4).reverse().map((h) => `<li><span>${esc(h.target)} ${esc(h.part)}</span><b>${h.dist.toFixed(0)}m　${esc(hp(h.dmg))}</b></li>`).join('');
    if (recent !== this._l) this.list.innerHTML = this._l = recent;
    const rows = lines(S, hp).map(([a, b]) => `<div class="gz-rg-row"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('');
    if (rows !== this._r) this.rows.innerHTML = this._r = rows;
  }
  remove() { this.el.remove(); }
}
