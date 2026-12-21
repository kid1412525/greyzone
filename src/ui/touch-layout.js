// ============================================================
// GREYZONE — タッチボタンの配置 (保存・適用) と「ボタン配置を編集」画面。タッチモードの時だけ使われる。
//  保存形式 (prefs.touchLayout): { ボタンID: { h:'l'|'r', x, v:'t'|'b', y, k, off } }  ← 既定との差分だけ
//    h/x = 左端 or 右端からの距離 (px), v/y = 上端 or 下端からの距離, k = 大きさ倍率, off = 非表示
//  画面の端からの相対で持つので、画面サイズが違ってもボタンは同じ側の端に付き、はみ出す分は適用時にクランプする。
//  prefs.touchOpacity = ボタン全体の不透明度 (0.3〜1)
// ============================================================
import { prefs, setPref } from '../settings.js';

let BTN = [];
export const registerButtons = (list) => { BTN = list; };
const SIZES = { fire: 22, sm: 13, use: 16, menu: 13 };
const fontBase = (cls = '') => (/gz-t-fire/.test(cls) ? SIZES.fire : /gz-t-use/.test(cls) ? SIZES.use : /gz-t-menu/.test(cls) ? SIZES.menu : /gz-t-sm/.test(cls) ? SIZES.sm : 14);
export const K_MIN = 0.6, K_MAX = 1.6;

/** 既定の配置 'r:16;b:22;s:104' / 'top;i:2' を正規形に */
export function parsePos(pos) {
  const p = Object.fromEntries(pos.split(';').map((s) => s.split(':')));
  if (p.i != null) return { h: 'r', x: 138 + (4 - +p.i) * 64, v: 't', y: 8, w: 58, ht: 42 };
  const s = +p.s || 60;
  return { h: p.l != null ? 'l' : 'r', x: +(p.l ?? p.r), v: 'b', y: +p.b, w: s, ht: s };
}
const num = (v, d) => (Number.isFinite(+v) ? +v : d);
/** 既定 + 保存値 (layout 省略時は prefs) → 実際の配置 */
export function resolve(b, layout = prefs.touchLayout) {
  const d = parsePos(b.pos), o = layout?.[b.id] || {};
  const r = { ...d, k: Math.min(K_MAX, Math.max(K_MIN, num(o.k, 1))), off: !!o.off, dw: d.w, dht: d.ht };
  if (o.h === 'l' || o.h === 'r') { r.h = o.h; r.x = num(o.x, d.x); r.v = o.v === 't' ? 't' : 'b'; r.y = num(o.y, d.y); }
  r.w = d.w * r.k; r.ht = d.ht * r.k;
  return r;
}
const viewW = () => document.documentElement.clientWidth || window.innerWidth;
const viewH = () => window.innerHeight;
/** 要素へ配置を反映 (画面外へ出ないようクランプ) */
export function applyPos(el, b, layout, W = viewW(), H = viewH()) {
  const r = resolve(b, layout);
  const x = Math.min(Math.max(0, r.x), Math.max(0, W - r.w)), y = Math.min(Math.max(0, r.y), Math.max(0, H - r.ht));
  const st = el.style;
  st.width = `${r.w}px`; st.height = `${r.ht}px`; st.fontSize = `${(fontBase(b.cls) * Math.min(1, 0.55 + r.k * 0.45)).toFixed(1)}px`;
  const sx = `calc(${x}px + var(--gz-s${r.h}))`, sy = `calc(${y}px + var(--gz-s${r.v}))`;
  st.left = r.h === 'l' ? sx : 'auto'; st.right = r.h === 'r' ? sx : 'auto';
  st.top = r.v === 't' ? sy : 'auto'; st.bottom = r.v === 'b' ? sy : 'auto';
  return r;
}
export const applyOpacity = (v = prefs.touchOpacity) => document.documentElement.style.setProperty('--gz-t-op', String(Math.min(1, Math.max(0.3, num(v, 1)))));

// ------------------------------------------------ 編集画面
let editing = null;
export function openEditor() {
  if (editing) return;
  const root = document.createElement('div');
  root.id = 'gz-t-edit';
  root.innerHTML = `<i class="gz-t-hint"></i><span class="gz-te-ring">移動スティック<br>(触った場所に出ます)</span>
    <div class="gz-te-panel">
      <div class="gz-te-h">ボタン配置を編集<small>ボタンをドラッグで移動 / タップで選択</small></div>
      <div class="gz-te-sel">選択中: <b data-sel>(ボタンをタップ)</b><button type="button" data-vis disabled>非表示にする</button></div>
      <label class="gz-te-row">大きさ<input type="range" min="60" max="160" step="5" value="100" data-k disabled><output data-kout>100%</output></label>
      <label class="gz-te-row">全体の不透明度<input type="range" min="30" max="100" step="5" value="100" data-op><output data-opout>100%</output></label>
      <div class="gz-te-act"><button type="button" data-reset>初期配置に戻す</button><button type="button" data-cancel>キャンセル</button><button type="button" data-save class="gz-te-primary">保存して閉じる</button></div>
    </div>`;
  document.body.appendChild(root);
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:var(--gz-sl);right:var(--gz-sr);top:var(--gz-st);bottom:var(--gz-sb);visibility:hidden;pointer-events:none';
  root.appendChild(probe);
  const cs = getComputedStyle(probe), ins = { l: parseFloat(cs.left) || 0, r: parseFloat(cs.right) || 0, t: parseFloat(cs.top) || 0, b: parseFloat(cs.bottom) || 0 };
  probe.remove();
  const oldOp = prefs.touchOpacity ?? 1;
  let work = JSON.parse(JSON.stringify(prefs.touchLayout || {})), op = oldOp, sel = null;
  const els = {};
  const panel = root.querySelector('.gz-te-panel');
  const q = (s) => root.querySelector(s);
  const rootRect = () => root.getBoundingClientRect();
  const refresh = (b) => { const el = els[b.id], r = applyPos(el, b, work, rootRect().width, rootRect().height); el.classList.toggle('gz-te-off', r.off); return r; };
  const syncPanel = () => {
    const b = BTN.find((x) => x.id === sel), r = b && resolve(b, work);
    q('[data-sel]').textContent = b ? b.label : '(ボタンをタップ)';
    q('[data-vis]').disabled = !b; q('[data-vis]').textContent = r?.off ? '表示する' : '非表示にする';
    const k = q('[data-k]'); k.disabled = !b; k.value = Math.round((r?.k ?? 1) * 100); q('[data-kout]').textContent = `${k.value}%`;
    q('[data-op]').value = Math.round(op * 100); q('[data-opout]').textContent = `${Math.round(op * 100)}%`;
    for (const id in els) els[id].classList.toggle('gz-te-sel', id === sel);
  };
  const select = (id) => { sel = id; syncPanel(); };
  const setOverride = (b, patch) => { work[b.id] = { ...(work[b.id] || {}), ...patch }; };
  const ensurePos = (b) => { const r = resolve(b, work); setOverride(b, { h: r.h, x: r.x, v: r.v, y: r.y }); };

  for (const b of BTN) {
    const el = document.createElement('div');
    el.className = `gz-t-btn gz-te-btn ${b.cls || ''} gz-vis`;
    el.innerHTML = `<span>${b.label}</span>`;
    els[b.id] = el; root.insertBefore(el, panel);
    let pid = null, sx = 0, sy = 0, r0 = null;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (pid !== null) return;
      pid = e.pointerId; sx = e.clientX; sy = e.clientY; r0 = el.getBoundingClientRect(); el.setPointerCapture(pid); select(b.id);
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pid) return;
      const R = rootRect(), w = r0.width, h = r0.height;
      const left = Math.min(Math.max(0, r0.left - R.left + e.clientX - sx), R.width - w), top = Math.min(Math.max(0, r0.top - R.top + e.clientY - sy), R.height - h);
      Object.assign(el.style, { left: `${left}px`, top: `${top}px`, right: 'auto', bottom: 'auto' });
    });
    const end = (e) => {
      if (e.pointerId !== pid) return;
      pid = null;
      const R = rootRect(), rc = el.getBoundingClientRect(), left = rc.left - R.left, top = rc.top - R.top;
      if (Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 3) {
        const h = left + rc.width / 2 < R.width / 2 ? 'l' : 'r', v = top + rc.height / 2 < R.height / 2 ? 't' : 'b';
        setOverride(b, { h, v, x: Math.round(h === 'l' ? left - ins.l : R.width - left - rc.width - ins.r), y: Math.round(v === 't' ? top - ins.t : R.height - top - rc.height - ins.b) });
      }
      refresh(b);
    };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    refresh(b);
  }
  applyOpacity(op);
  root.addEventListener('pointerdown', (e) => { if (e.target === root) select(null); e.stopPropagation(); });
  root.addEventListener('contextmenu', (e) => e.preventDefault());

  q('[data-k]').addEventListener('input', (e) => {
    const b = BTN.find((x) => x.id === sel); if (!b) return;
    ensurePos(b); setOverride(b, { k: +e.target.value / 100 }); refresh(b); q('[data-kout]').textContent = `${e.target.value}%`;
  });
  q('[data-op]').addEventListener('input', (e) => { op = +e.target.value / 100; applyOpacity(op); q('[data-opout]').textContent = `${e.target.value}%`; });
  q('[data-vis]').addEventListener('click', () => {
    const b = BTN.find((x) => x.id === sel); if (!b) return;
    setOverride(b, { off: !resolve(b, work).off }); refresh(b); syncPanel();
  });
  q('[data-reset]').addEventListener('click', () => { work = {}; op = 1; applyOpacity(1); BTN.forEach(refresh); syncPanel(); });
  const close = () => { root.remove(); editing = null; };
  q('[data-cancel]').addEventListener('click', () => { applyOpacity(oldOp); close(); });
  q('[data-save]').addEventListener('click', () => {
    const clean = {};
    for (const b of BTN) {
      const o = work[b.id]; if (!o) continue;
      const c = {};
      if (o.h) { const d = parsePos(b.pos); if (o.h !== d.h || o.v !== d.v || o.x !== d.x || o.y !== d.y) Object.assign(c, { h: o.h, x: o.x, v: o.v, y: o.y }); }
      if (o.k && Math.abs(o.k - 1) > 0.001) c.k = o.k;
      if (o.off) c.off = true;
      if (Object.keys(c).length) clean[b.id] = c;
    }
    setPref('touchLayout', clean); setPref('touchOpacity', op);
    applyOpacity(op); window.dispatchEvent(new Event('gz-touch-layout')); close();
  });
  panel.querySelectorAll('button').forEach((x) => x.addEventListener('pointerdown', (e) => e.stopPropagation()));
  syncPanel();
  editing = root;
}
