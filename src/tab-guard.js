// Ctrl is crouch, so Ctrl+W (crouch-walk) would close the browser tab.
//  - During a raid: closing / reloading the tab asks for confirmation (beforeunload).
//  - In full screen (button in 設定, or the game's own fullscreen): the Keyboard Lock API captures
//    Ctrl+W / Ctrl+T / Ctrl+N etc. so they reach the game instead of the browser (Chrome / Edge).
// Keyboard Lock list: all keys except MetaLeft / MetaRight, so Windows-key shortcuts (Win+D, Win+Shift+S, Win+Tab…) still work.
const LOCK_KEYS = [
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => 'Key' + c),
  ...'0123456789'.split('').map((d) => 'Digit' + d),
  ...Array.from({ length: 24 }, (_, i) => 'F' + (i + 1)).filter((k) => k !== 'F11'),      // F11 stays with the browser: the way out everyone knows
  ...'0123456789'.split('').map((d) => 'Numpad' + d),
  'NumpadAdd', 'NumpadSubtract', 'NumpadMultiply', 'NumpadDivide', 'NumpadDecimal', 'NumpadEnter', 'NumpadEqual', 'NumLock',
  'Escape', 'Tab', 'CapsLock', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'ContextMenu',
  'Space', 'Enter', 'Backspace', 'Delete', 'Insert', 'Home', 'End', 'PageUp', 'PageDown',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PrintScreen', 'ScrollLock', 'Pause',
  'Backquote', 'Minus', 'Equal', 'BracketLeft', 'BracketRight', 'Backslash', 'Semicolon', 'Quote', 'Comma', 'Period', 'Slash', 'IntlBackslash', 'IntlRo', 'IntlYen',
  'Convert', 'NonConvert', 'KanaMode', 'Lang1', 'Lang2',
];

export function installTabGuard(game) {
  // raid: right-click (with or without Ctrl) must never open the browser menu, wherever the cursor is
  document.addEventListener('contextmenu', (e) => {
    if ((game.state === 'raid' || game.state === 'dying') && !e.target.closest?.('.gz-inv, .gz-menu, .gz-layer, input, textarea')) e.preventDefault();
  }, true);
  window.addEventListener('beforeunload', (e) => {
    if (game.state === 'raid' || game.state === 'dying') { e.preventDefault(); e.returnValue = ''; }
  });
  // Keyboard Lock also captures Esc, so in full screen a short Esc press reaches the page and no longer releases the
  // pointer lock — the pause menu (shown on lock loss) never opened. Release the lock ourselves, like the browser does
  // outside full screen. Handlers that consumed Esc (inventory, tutorial, dialogs…) run first and win.
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Escape' || e.defaultPrevented || e.repeat || !document.fullscreenElement || !document.pointerLockElement) return;
    if (game.state !== 'raid' || game.inv?.isOpen) return;
    document.exitPointerLock();
  });
  // Ways out of full screen (the lock above takes the usual ones away): Esc twice, F11, Ctrl+⌘+F, a button at the top edge, buttons in the pause menu and in 設定.
  let escAt = -1e9;
  window.addEventListener('keydown', (e) => {
    if (e.repeat || !isFullscreen()) return;
    if (e.code === 'F11' || (e.code === 'KeyF' && e.metaKey && e.ctrlKey)) { e.preventDefault(); e.stopImmediatePropagation(); leaveFullscreen(); return; }
    if (e.code !== 'Escape') return; const n = performance.now(), quick = n - escAt < 600; escAt = n;
    if (quick && (game.state !== 'raid' || document.getElementById('pause')?.classList.contains('show'))) { escAt = -1e9; e.preventDefault(); e.stopImmediatePropagation(); leaveFullscreen(); }
  }, true);
  const tab = document.createElement('button'); tab.type = 'button'; tab.className = 'gz-fs-out'; document.body.appendChild(tab); let hide = 0;
  const show = (ms) => { tab.innerHTML = '✕ 全画面をやめる<em>Esc を2回 / F11</em>'; tab.classList.add('show'); clearTimeout(hide); hide = setTimeout(() => tab.classList.remove('show'), ms); };
  tab.addEventListener('mousedown', (e) => e.stopPropagation()); tab.addEventListener('click', (e) => { e.stopPropagation(); tab.classList.remove('show'); leaveFullscreen(); });
  document.addEventListener('mousemove', (e) => { if (e.clientY < 5 && isFullscreen() && !document.pointerLockElement) show(2500); });
  document.addEventListener('fullscreenchange', () => { if (isFullscreen()) show(4500); else tab.classList.remove('show'); for (const b of document.querySelectorAll('#pause [data-fs]')) b.textContent = isFullscreen() ? '全画面をやめる / EXIT FULLSCREEN' : '全画面にする / FULLSCREEN'; });
  document.querySelector('#pause [data-fs]')?.addEventListener('click', () => (isFullscreen() ? leaveFullscreen() : enterFullscreen()));
  document.addEventListener('fullscreenchange', () => {
    try {
      if (document.fullscreenElement) navigator.keyboard?.lock?.(LOCK_KEYS).catch(() => {});   // every key but the Windows / ⌘ key (Ctrl+1..9 tab switch, Ctrl+W/T/N…) goes to the game; Win+◯ stays with the OS; Esc → browser exits fullscreen only on a long press
      else navigator.keyboard?.unlock?.();
    } catch (e) { /* unsupported */ }
  });
}

// A browser grants full screen only within a few seconds of a real press. A sortie can take longer than that to load, and a press during a heavy
// frame can be refused as well: the wish is then kept, and the next press of the mouse, a key or a finger asks again.
const current = () => document.fullscreenElement || document.webkitFullscreenElement;
const GESTURES = ['mousedown', 'pointerup', 'click', 'keydown'];
let wishUntil = 0, armed = false, busy = 0;
const ask = async () => {
  const el = document.documentElement, f = el.requestFullscreen || el.webkitRequestFullscreen; if (!f) return false;
  if (current()) return true; if (performance.now() - busy < 1500) return true;      // one request at a time; an answer that never comes does not block for good
  busy = performance.now();
  try { await f.call(el, { navigationUI: 'hide' }); return true; } catch (e) { return !!current(); } finally { busy = 0; }
};
const disarm = () => { if (!armed) return; armed = false; for (const t of GESTURES) window.removeEventListener(t, again, true); };
const again = (e) => { if (!e.isTrusted || e.code === 'Escape') return; if (current() || performance.now() > wishUntil) return disarm(); ask().then((ok) => { if (ok && current()) disarm(); }); };
export const canFullscreen = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen) && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true);
export const isFullscreen = () => !!current();
/** Ask for full screen; when refused, ask again at the next presses during `keep` ms. → true once granted at the first try */
export async function enterFullscreen(keep = 60000) {
  if (!canFullscreen()) return false;
  wishUntil = performance.now() + keep; if (!armed) { armed = true; for (const t of GESTURES) window.addEventListener(t, again, true); }
  const ok = await ask(); if (ok && current()) disarm(); return ok;
}
export async function leaveFullscreen() { wishUntil = 0; disarm(); try { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) { /* already out */ } }
document.addEventListener('fullscreenchange', () => { if (current()) disarm(); });

const fsLabel = () => (isFullscreen() ? '全画面をやめる<em>EXIT</em>' : '全画面にする<em>FULLSCREEN</em>');
export const fullscreenHTML = () => `<div class="gz-set-row"><label><b>全画面モード</b><em>FULLSCREEN</em><small style="display:block;color:var(--gz-dim);font-size:10.5px">全画面中は Ctrl+数字・Ctrl+W などでタブが切り替わったり閉じたりしない（Chrome / Edge）。解除は Esc を2回・F11・画面の上端にマウス</small></label>
  <div style="display:flex;gap:8px"><button class="gz-btn" data-fullscreen>${fsLabel()}</button></div></div>`;

export function bindFullscreen(el) {
  const sync = () => { if (!el.isConnected) return document.removeEventListener('fullscreenchange', sync); const b = el.querySelector('[data-fullscreen]'); if (b) b.innerHTML = fsLabel(); };
  document.addEventListener('fullscreenchange', sync);
  el.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-fullscreen]')) return; if (isFullscreen()) return leaveFullscreen();
    const say = (m) => import('./ui/inventory-ui.js').then((q) => q.toast(m, 'warn')).catch(() => {});
    if (!canFullscreen()) return say('この画面では全画面が使えない。Chrome か Edge の普通のタブで開いてください（F11 でも全画面になる）');
    if (!await enterFullscreen()) say('ブラウザがまだ受け付けなかった。もう一度どこかをクリックすると全画面になる');
  });
}
