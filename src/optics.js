// ============================================================
// GREYZONE — variable-magnification optics (可変倍率スコープ).
// An optic def (sight mod, or a weapon with a built-in scope) may declare
//   zoomRange: [min, max]   magnification range (camera zoom, e.g. [1, 4])
//   zoomSteps: [...]        optional explicit steps (default: geometric ~×1.26)
//   zoomDefault: n          optional magnification when first mounted (default: max)
// While aiming with such an optic the mouse wheel (and BIND zoomIn / zoomOut)
// steps the magnification. The chosen value is stored on the weapon instance
// (it.zoom / it.zoomOf = optic id) so it persists between ADS sessions and saves;
// mounting a different optic falls back to that optic's default.
// mods.js wstats() reads liveZoom() so main.js FOV + player.js sensitivity follow.
// ============================================================
import { def } from './items.js';
import { clamp, damp } from './utils.js';
import { updateThermal, isThermal } from './thermal.js';   // thermal sights (white-hot post pass)
import { rayBot } from './bot-hit.js';

export const SCOPE_K = 1.6;   // main.js: scoped camera zoom = adsZoom * 1.6

const stepCache = new WeakMap();
/** Magnification steps of a variable optic def. */
export function zoomSteps(d) {
  let s = stepCache.get(d);
  if (s) return s;
  const [lo, hi] = d.zoomRange;
  if (Array.isArray(d.zoomSteps) && d.zoomSteps.length > 1) s = [...new Set(d.zoomSteps.map((v) => clamp(+v, lo, hi)))].sort((a, b) => a - b);
  else {
    const n = Math.max(2, Math.round(Math.log(hi / lo) / Math.log(1.26))) + 1;
    s = Array.from({ length: n }, (_, i) => Math.round(lo * (hi / lo) ** (i / (n - 1)) * 10) / 10);
  }
  stepCache.set(d, s);
  return s;
}
/** Range label, e.g. "1–6×". */
export const zoomRangeLabel = (d) => `${fmtMag(d.zoomRange[0])}–${fmtMag(d.zoomRange[1])}×`;
const fmtMag = (v) => (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1));

/** { d, id } of the variable optic on weapon instance w (sight mod, else built-in), or null. */
export function zoomSource(w) {
  if (!w || !w.id) return null;
  const sm = w.mods?.sight;
  if (sm) { const m = def(sm); return m?.zoomRange ? { d: m, id: sm.id } : null; }
  const d = def(w);
  return d?.type === 'weapon' && d.zoomRange ? { d, id: w.id } : null;
}
/** Target (chosen) magnification for weapon w. */
export function zoomTarget(w, src = zoomSource(w)) {
  if (!src) return null;
  const [lo, hi] = src.d.zoomRange;
  if (w.zoomOf === src.id && Number.isFinite(w.zoom)) return clamp(w.zoom, lo, hi);
  return clamp(src.d.zoomDefault ?? hi, lo, hi);
}

// smoothed magnification per weapon instance (transient: never serialized)
const live = new WeakMap();
/** Current (smoothed) magnification of w — used by wstats(). */
export function liveZoom(w, src = zoomSource(w)) {
  if (!src) return null;
  const t = zoomTarget(w, src), L = live.get(w);
  return L && L.id === src.id ? L.v : t;
}

/** Step the magnification of w by dir (+1 in / -1 out). Returns the new value or null if unchanged. */
export function stepZoom(w, dir, src = zoomSource(w)) {
  if (!src || !dir) return null;
  const steps = zoomSteps(src.d), cur = zoomTarget(w, src);
  let i = 0;
  for (let k = 0; k < steps.length; k++) if (Math.abs(steps[k] - cur) < Math.abs(steps[i] - cur)) i = k;
  // a remembered value between steps: move to the next step in that direction
  if (dir > 0 && steps[i] > cur + 1e-6) i--;
  if (dir < 0 && steps[i] < cur - 1e-6) i++;
  const j = clamp(i + Math.sign(dir), 0, steps.length - 1);
  const v = steps[j];
  if (Math.abs(v - cur) < 1e-6) return null;
  w.zoom = v; w.zoomOf = src.id;
  return v;
}

// ---------------- range finder of the signature optics (autoZero) ----------------
/** Distance (m) to what a line of sight meets — a living enemy or the world — or null when it meets nothing within max. */
export function aimRange(g, o, d, max = 420) {
  const w = g.phys?.raycast(o.x, o.y, o.z, d.x, d.y, d.z, max);
  let t = w ? w.t : max, hit = !!w;
  for (const b of g.bots?.bots || []) {
    if (!b.alive) continue;
    const h = rayBot(b, o.x, o.y, o.z, d.x, d.y, d.z, t);
    if (h && h.t < t) { t = h.t; hit = true; }
  }
  for (const m of (g.rangeMode && g.world?.rt?.dummies) || []) if (m.up) {   // shooting range: man targets (upright cylinder)
    const px = m.pos.x - o.x, pz = m.pos.z - o.z, k = px * d.x + pz * d.z, q = Math.hypot(d.x, d.z) ** 2;
    if (k > 0 && q > 0) { const tt = k / q, y = o.y + d.y * tt - m.pos.y; if (tt < t && Math.hypot(d.x * tt - px, d.z * tt - pz) < 0.28 && y > 0 && y < 1.8) { t = tt; hit = true; } }
  }
  return hit ? t : null;
}

// ---------------- wheel input (capture phase: wheel never reaches other handlers while zooming) ----------------
let wheelAcc = 0, wheelActive = false, activeAt = 0;
/** True while the scroll wheel is reserved for scope magnification (ADS with a variable optic). */
export const wheelCaptured = () => wheelActive && performance.now() - activeAt < 2500;   // stale if the raid loop stopped (generous: slow frames)
if (typeof window !== 'undefined') {
  window.addEventListener('wheel', (e) => {
    if (!wheelCaptured()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const px = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    wheelAcc = clamp(wheelAcc + px, -400, 400);
  }, { capture: true, passive: false });
}

// ---------------- per-frame controller (called from Player.update) ----------------
let hudEl = null, flashT = 0, shownTxt = '', rngT = 0;
function hudNode(g) {
  const root = g.hud?.root;
  if (!root) return null;
  if (!hudEl || !hudEl.isConnected) {
    hudEl = document.createElement('div');
    hudEl.className = 'h-vzoom';
    hudEl.innerHTML = '<b></b><em>MAG</em><div class="h-vzoom-bar"><i></i></div><div class="h-vzoom-rng"><b></b><em>測距・弾道補正</em></div>';
    root.appendChild(hudEl);
    shownTxt = '';
  }
  return hudEl;
}

/** P = Player, ads = player is (trying to) aim, controls = input allowed. */
export function updateScopeZoom(P, ads, dt, controls) {
  const g = P.game, input = g.input, it = P.item;
  const src = it ? zoomSource(it) : null;
  const active = !!(src && ads && controls);
  wheelActive = active; activeAt = performance.now();
  let dir = 0;
  if (active) {
    // one step per wheel notch (~100px); wheel up = zoom in
    while (wheelAcc <= -50) { dir++; wheelAcc += 100; }
    while (wheelAcc >= 50) { dir--; wheelAcc -= 100; }
    if (Math.abs(wheelAcc) < 50) wheelAcc *= Math.exp(-6 * dt);   // trackpad leftovers fade
    if (input.pressed('zoomIn')) dir++;
    if (input.pressed('zoomOut')) dir--;
  } else wheelAcc = 0;
  let changed = false;
  for (let n = Math.abs(dir); n > 0; n--) {
    const v = stepZoom(it, Math.sign(dir), src);
    if (v == null) {   // at the end of the range: dull tick once
      if (!changed) g.audio?.sfx('firemode', { pitch: 0.55, volume: 0.25 });
      break;
    }
    changed = true;
  }
  if (changed) {
    const [lo, hi] = src.d.zoomRange, k = (it.zoom - lo) / Math.max(1e-6, hi - lo);
    g.audio?.sfx('firemode', { pitch: 1.05 + k * 0.5, volume: 0.35 });
    flashT = 0.9;
  }
  // smooth the FOV toward the chosen magnification
  if (src) {
    const t = zoomTarget(it, src), L = live.get(it);
    if (!L || L.id !== src.id) live.set(it, { id: src.id, v: t });
    else L.v = Math.abs(L.v - t) < 0.005 ? t : damp(L.v, t, 14, dt);
  }
  // thermal image while looking through a thermal sight
  const therm = updateThermal(g, it, !!(it && P.adsK > 0.85 && isThermal(it)), dt, changed);
  // HUD readout + scope ring (low magnification = wider eyebox)
  flashT = Math.max(0, flashT - dt);
  const el = hudNode(g);
  if (!el) return;
  const scoped = !!(src && P.adsK > 0.85 && g.state === 'raid' && src.d.scope !== false);
  el.classList.toggle('on', scoped);
  el.classList.toggle('hot', scoped && flashT > 0);
  const ring = g.hud.el?.scope;
  if (ring) {
    ring.classList.toggle('gz-vz', !!src);
    ring.classList.toggle('gz-thermal', therm);
    const thin = !!(it?.mods?.sight && def(it.mods.sight)?.thinRim);   // thin-rim optics: bigger lens, hairline housing (style.css .gz-thin)
    ring.classList.toggle('gz-thin', thin);
    if (src) { const k = clamp((2.6 - liveZoom(it, src)) / 1.6, 0, 1), r0 = thin ? 56 : 48; ring.style.setProperty('--vz-r', `${(r0 + (thin ? 40 : 42) * k * k).toFixed(1)}vh`); }
    else if (thin) ring.style.setProperty('--vz-r', '56vh');
    else ring.style.removeProperty('--vz-r');   // 48vh (lens ≈ full screen height) … 1× ≈ 90vh: only the screen corners darken
  }
  const auto = scoped && !!src.d.autoZero;
  el.classList.toggle('rng', auto);
  if (!scoped) return;
  if (auto && (rngT -= dt) <= 0) {   // 測距: 8 readings a second
    rngT = 0.12;
    const m = aimRange(g, P.eye, P.forward);
    el.querySelector('.h-vzoom-rng b').textContent = m == null ? '--- m' : `${m < 100 ? m.toFixed(1) : Math.round(m)} m`;
  }
  const t = zoomTarget(it, src), [lo, hi] = src.d.zoomRange;
  const txt = `${t.toFixed(1)}×`, tag = therm ? 'THERMAL' : 'MAG';
  if (txt + tag !== shownTxt) {
    el.querySelector('b').textContent = txt;
    el.querySelector('em').textContent = tag;
    el.querySelector('i').style.width = `${(Math.log(t / lo) / Math.log(hi / lo) * 100).toFixed(1)}%`;
    shownTxt = txt + tag;
  }
}
