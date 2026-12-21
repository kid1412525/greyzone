// ============================================================
// GREYZONE — タッチ端末モードの判定と画面サイズ調整 (スマホ / タブレット)
//   - touchMode: ?touch=1 で強制オン / ?touch=0 で強制オフ / 設定「タッチ操作」(自動・オン・オフ)
//     自動 = 主ポインターが指 (pointer: coarse) で、タッチ可能な端末
//   - 依存なし (settings.js / input.js から読むため、localStorage を直接読む)
//   - installTouchViewport(): meta viewport の width を動的に決めて、横向きで論理 1100〜1400 × 600 前後に
//     縮小表示する。縦向きの時は「横向きにしてください」を全面表示する。
// ============================================================
const SETTINGS_KEY = 'greyzone_settings_v1';
const FS_BAD_KEY = 'greyzone_touch_fs_bad';

function stored() {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {}; } catch (e) { return {}; }
}

function detect() {
  const q = /[?&]touch=([^&#]*)/.exec(location.search);
  if (q) return q[1] === '1' || q[1] === 'true' || q[1] === 'on';
  const mode = stored().touchMode;
  if (mode === 'on') return true;
  if (mode === 'off') return false;
  let coarse = false;
  try { coarse = matchMedia('(pointer: coarse)').matches; } catch (e) { /* */ }
  const touchable = (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window;
  return coarse && touchable;
}

export const touchMode = detect();
/** URL で強制されているか (設定画面の注記用) */
export const touchForced = /[?&]touch=/.test(location.search);
/** 1 指のドラッグ量 → マウス移動量 (カウント) への倍率。設定「タッチ視点感度」を掛ける */
export const touchLookSens = () => 1.7 * Math.min(2.5, Math.max(0.3, +stored().touchSens || 1));

let sizeInfo = { w: 1280, h: 600, scale: 1 };
/** 現在の論理サイズ / 縮尺 (論理 px あたりの実デバイス px) */
export const touchSize = () => sizeInfo;

function isStandalone() {
  return !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches));
}

export function installTouchViewport() {
  if (!touchMode) return;
  const root = document.documentElement;
  root.classList.add('gz-touch');
  let meta = document.querySelector('meta[name="viewport"]');
  if (!meta) { meta = document.createElement('meta'); meta.name = 'viewport'; document.head.appendChild(meta); }

  const rot = document.createElement('div');
  rot.id = 'gz-rotate';
  rot.innerHTML = '<div class="gz-rot-box"><div class="gz-rot-ico">⟳</div><b>横向きにしてください</b><em>PLEASE ROTATE YOUR DEVICE</em><small>このゲームは横画面専用です</small></div>';
  document.body.appendChild(rot);

  let lastKey = '', wantW = 0, retries = 0, retryT = 0;
  const content = (portrait, W) => (portrait
    ? 'width=device-width, initial-scale=1, user-scalable=no, viewport-fit=cover'
    : `width=${W}, user-scalable=no, viewport-fit=cover`);
  const apply = () => {
    const portrait = matchMedia('(orientation: portrait)').matches;
    // iOS は screen.width が回転しても変わらないので、短辺 / 長辺で扱う
    const sw = Math.max(screen.width, screen.height), sh = Math.min(screen.width, screen.height);
    const aspect = sw / Math.max(1, sh);
    const W = Math.min(1400, Math.max(1240, Math.round(600 * aspect)));
    const key = portrait ? 'p' : `l${W}`;
    wantW = portrait ? 0 : W;
    if (key !== lastKey) { lastKey = key; meta.setAttribute('content', content(portrait, W)); }
    else if (wantW && Math.abs(window.innerWidth - wantW) > 3 && retries < 6 && performance.now() - retryT > 250) {
      // 全画面の出入りなどでブラウザが viewport 指定を忘れた時: いったん別の値にしてから戻して再評価させる
      retries++; retryT = performance.now();
      meta.setAttribute('content', 'width=device-width, user-scalable=no, viewport-fit=cover');
      requestAnimationFrame(() => meta.setAttribute('content', content(false, wantW)));
    } else if (!wantW || Math.abs(window.innerWidth - wantW) <= 3) retries = 0;
    root.classList.toggle('gz-portrait', portrait);
    sizeInfo = { w: window.innerWidth, h: window.innerHeight, scale: (portrait ? sh : sw) / Math.max(1, window.innerWidth) };
  };
  apply();
  window.addEventListener('resize', apply);
  window.addEventListener('orientationchange', () => setTimeout(apply, 120));
  try { matchMedia('(orientation: portrait)').addEventListener('change', apply); } catch (e) { /* */ }

  // iOS ignores user-scalable=no: block pinch / double-tap zoom ourselves
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  let lastEnd = 0;
  document.addEventListener('touchend', (e) => {
    const n = performance.now();
    if (n - lastEnd < 300 && !e.target.closest?.('input, textarea, select')) e.preventDefault();   // double-tap zoom
    lastEnd = n;
  }, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });

  // 横画面ロック (全画面中のみ効く端末が多い)
  const lockLandscape = () => { try { screen.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch (e) { /* */ } };
  document.addEventListener('fullscreenchange', () => {
    retries = 0; setTimeout(apply, 150); setTimeout(apply, 600);
    if (!document.fullscreenElement) return;
    lockLandscape();
    // 端末によっては全画面中に meta viewport が無視されて UI が拡大表示になる → 検出したら全画面を取り下げ、以後は使わない
    setTimeout(() => {
      if (document.fullscreenElement && wantW && Math.abs(window.innerWidth - wantW) > 8) {
        try { localStorage.setItem(FS_BAD_KEY, '1'); } catch (e) { /* */ }
        document.exitFullscreen?.().catch?.(() => {});
        import('./ui/inventory-ui.js').then((m) => m.toast('この端末では全画面にすると画面サイズが崩れるため解除した（ホーム画面に追加すると全画面で遊べる）', 'warn')).catch(() => {});
      }
    }, 900);
  });
  if (isStandalone()) lockLandscape();
}

/** この端末で全画面にすると viewport が壊れると分かっている */
export const fullscreenBroken = () => { try { return localStorage.getItem(FS_BAD_KEY) === '1'; } catch (e) { return false; } };
/** 全画面ボタン用: iOS Safari は requestFullscreen 非対応 (ホーム画面追加を案内) */
export const canFullscreen = () => !fullscreenBroken() && !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
export async function toggleFullscreen() {
  const d = document, el = d.documentElement;
  try {
    if (d.fullscreenElement || d.webkitFullscreenElement) { await (d.exitFullscreen || d.webkitExitFullscreen).call(d); return false; }
    await (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' });
    return true;
  } catch (e) { return false; }
}
