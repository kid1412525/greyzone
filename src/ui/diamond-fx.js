// ダイヤモンド「紅涙」の発見・持ち帰りの演出と記録の表示、金・赤の品を手にした時の控えめな演出。
// どれも pointer-events なし・画面の端か結果の紙の中だけ（操作と視界を止めない）。設定の「取得演出」でオフ。
import { prefs } from '../settings.js';
import { FACETS } from '../diamond-model.js';
import { diamondBanner, diamondStats, DIAMOND_ID } from '../diamond.js';
import { shownRarity } from '../rarity.js';
import { mapMeta } from '../maps/index.js';
import { RAID_TIERS } from '../high-rate.js';
import { playRare } from './rare-sfx.js';
import './diamond-fx.css';

globalThis.document?.documentElement.classList.toggle('gz-norarefx', !prefs.rareFx);

// ------------------------------------------------------------ 立体の宝石（2D の画布に描く。WebGL を増やさない）
const norm3 = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const LIGHTS = [[[-0.55, 0.65, 0.52], 1.0, 14], [[0.75, 0.25, 0.6], 0.7, 22], [[0.05, 0.98, -0.2], 0.8, 6], [[-0.9, -0.2, 0.4], 0.35, 10], [[0.3, -0.7, 0.65], 0.45, 18], [[0, 0, 1], 0.18, 3]].map(([d, i, p]) => [norm3(d), i, p]);

export function drawGem(ctx, size, yaw, tilt = 0.5) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt), k = size * 0.44;
  const rot = ([x, y, z]) => { const x1 = x * cy + z * sy, z1 = z * cy - x * sy; return [x1, y * ct - z1 * st, y * st + z1 * ct]; };
  const faces = FACETS.map((f) => {
    const p = f.map(rot), u = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], v = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
    return { p, n: norm3([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]) };
  });
  ctx.clearRect(0, 0, size, size);
  const at = (q) => [size / 2 + q[0] * k * (1 + q[2] * 0.08), size * 0.46 - q[1] * k * (1 + q[2] * 0.08)];
  ctx.lineJoin = 'round';
  for (const front of [false, true]) {   // 奥の面（透けて見える）→ 手前の面
    for (const { p, n } of faces) {
      if ((n[2] > 0) !== front) continue;
      const m = front ? n : [-n[0], -n[1], -n[2]];
      const r = [2 * m[2] * m[0], 2 * m[2] * m[1], 2 * m[2] * m[2] - 1];   // 視線 (0,0,1) の反射
      let lit = 0, spark = 0;
      for (const [d, i, pw] of LIGHTS) { const c = Math.max(0, r[0] * d[0] + r[1] * d[1] + r[2] * d[2]); lit += i * c ** pw; spark += i * c ** (pw * 5); }
      const band = 0.5 + 0.5 * Math.sin(r[0] * 9 + r[1] * 13);   // 部屋の映り込みの明暗
      const R = Math.min(255, (front ? 62 : 90) + 150 * band * 0.6 + 190 * lit + 90 * spark), G = Math.min(255, 4 + 45 * lit * lit + 235 * spark), B = Math.min(255, 14 + 55 * lit * lit + 235 * spark);
      ctx.beginPath(); p.forEach((q, i) => { const [x, y] = at(q); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.closePath();
      ctx.fillStyle = ctx.strokeStyle = `rgba(${R | 0},${G | 0},${B | 0},${front ? 0.82 : 1})`;
      ctx.fill(); ctx.lineWidth = 0.6; ctx.stroke();
      if (front && spark > 0.55) { const [x, y] = at(p[0]), s = size * 0.07 * Math.min(1.4, spark); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(x - s, y - 0.6, s * 2, 1.2); ctx.fillRect(x - 0.6, y - s, 1.2, s * 2); }
    }
  }
}

/** 回る宝石の画布。画面から外れたら止まる。spin=false は1枚だけ描く。 */
export function gemCanvas(size, spin = true) {
  const c = document.createElement('canvas'), dpr = Math.min(2, globalThis.devicePixelRatio || 1), px = Math.round(size * dpr);
  c.width = c.height = px; c.className = 'gz-gem'; c.style.width = c.style.height = `${size}px`;
  const ctx = c.getContext('2d');
  drawGem(ctx, px, 0.35);
  if (spin) {
    const t0 = performance.now(); let shown = false;
    const step = (now) => {
      if (c.isConnected) shown = true; else if (shown || now - t0 > 1000) return;
      drawGem(ctx, px, 0.35 + (now - t0) / 1400);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  return c;
}

// ------------------------------------------------------------ 発見
export function diamondDiscovered(profile, audio, doc = globalThis.document) {
  if (!prefs.rareFx) { diamondBanner(doc); return; }   // オフ: 小さな帯だけ
  playRare(audio, 'rare_dia_found');
  if (!doc?.body) return;
  doc.querySelector('.gz-dia-card')?.remove();
  const s = diamondStats(profile), el = doc.createElement('div');
  el.className = 'gz-dia-card';
  el.innerHTML = `<div><small>${s.found === 1 && !s.before ? '初発見' : `通算 ${s.found} 回目の発見`}</small><b>ダイヤモンド「紅涙」</b><em>RED TEAR</em></div>`;
  el.prepend(gemCanvas(76));
  doc.body.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

// ------------------------------------------------------------ 記録の表示
const pad = (n) => String(n).padStart(2, '0');
const when = (at) => { if (!at) return '—'; const t = new Date(at); return `${t.getFullYear()}/${pad(t.getMonth() + 1)}/${pad(t.getDate())} ${pad(t.getHours())}:${pad(t.getMinutes())}`; };
const place = (r) => `${r?.map ? mapMeta(r.map).name : '—'} · ${RAID_TIERS[r?.tier || 'normal']?.jp || r.tier}`;
const cell = (k, v) => `<div><span>${k}</span><b>${v}</b></div>`;
const totals = (s) => cell('累計発見', `${s.found} 回`) + cell('累計持ち帰り', `${s.outAll} 回`) + cell('持ち帰り成功率', s.rate == null ? '—' : `${Math.round(s.rate * 100)}%`)
  + cell('初発見まで', s.firstRaids ? `${s.firstRaids} 出撃` : '—');

export function resultCardHTML(profile, end) {
  const s = diamondStats(profile), m = s.log[s.log.length - 1];
  const title = end.saved ? 'セキュアポーチで持ち帰った' : end.first ? '初めての持ち帰り' : '持ち帰り成功';
  return `<div class="gz-dia-head"><small>至宝 · ${title}</small><b>ダイヤモンド「紅涙」</b><span>${when(m?.at)} · ${place(m)}</span></div>
    <div class="gz-dia-grid">${totals(s)}${cell('前回の発見から', m?.gap != null ? `${m.gap} 出撃` : '—')}</div>`;
}

/** 結果画面。end = endDiamond の戻り（持ち帰れていない時は何もしない）。 */
export function diamondResultUI(root, end, profile, audio) {
  const card = root?.querySelector('.gz-res-card');
  if (!card || !(end?.out || end?.saved)) return;
  const el = document.createElement('section');
  el.className = 'gz-dia-result';
  el.innerHTML = resultCardHTML(profile, end);
  el.prepend(gemCanvas(132, !!prefs.rareFx));
  const at = card.querySelector('.gz-res-stats');
  if (at) at.before(el); else card.appendChild(el);
  playRare(audio, 'rare_dia_home');
}

/** 記録タブの図鑑。一度も見つけていなければ何も出さない。 */
export function diamondRecordHTML(profile) {
  const s = diamondStats(profile);
  if (!s.ever) return '';
  const rows = s.log.slice().reverse().slice(0, 8).map((r) => `<li><span>${when(r.at)}</span><span>${place(r)}</span><span>${r.how === 'saved' ? 'セキュアで保護' : '脱出で持ち帰り'}</span></li>`).join('');
  return `<section class="gz-rc-sec gz-dia-rec"><h4>ダイヤモンド「紅涙」<em>RED TEAR</em></h4>
    <div class="gz-dia-grid">${totals(s)}${cell('前回の発見から', s.sinceLast == null ? '—' : `${s.sinceLast} 出撃`)}${cell('死亡保護', `${s.saved} 回`)}</div>
    ${rows ? `<ul>${rows}</ul>` : ''}</section>`;
}

// ------------------------------------------------------------ 金・赤の品を手にした時
let lastTake = 0;
/** 持ち物の移動の前に呼び、戻り値に成否を渡す。出撃中に箱や死体から自分の側へ移した時だけ鳴る。 */
export function watchRare(ui, it, from) {
  const loot = ui.mode === 'raid' && !!from?.grid && ui.isLoot(from.grid);
  return (ok) => {
    if (!ok || !loot || !prefs.rareFx || ui.isLoot(ui.allGrids().find((g) => g.has(it)))) return;
    const r = it.id === DIAMOND_ID ? 5 : shownRarity(it);
    if (r < 4 || performance.now() - lastTake < 250) return;
    lastTake = performance.now();
    playRare(ui.opts.audio, r >= 5 ? 'rare_take5' : 'rare_take4');
    setTimeout(() => ui.root?.querySelector(`[data-uid="${it.uid}"]`)?.classList.add('gz-rare-got', `gz-rare-got-${r}`), 0);   // 描き直した後の自分の側のマス
  };
}
