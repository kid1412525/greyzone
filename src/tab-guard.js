// Ctrl is crouch, so Ctrl+W (crouch-walk) would close the browser tab.
//  - During a raid: closing / reloading the tab asks for confirmation (beforeunload).
//  - In full screen (button in 設定, or the game's own fullscreen): the Keyboard Lock API captures
//    Ctrl+W / Ctrl+T / Ctrl+N etc. so they reach the game instead of the browser (Chrome / Edge).
export function installTabGuard(game) {
  // raid: right-click (with or without Ctrl) must never open the browser menu, wherever the cursor is
  document.addEventListener('contextmenu', (e) => {
    if ((game.state === 'raid' || game.state === 'dying') && !e.target.closest?.('.gz-inv, .gz-menu, .gz-layer, input, textarea')) e.preventDefault();
  }, true);
  window.addEventListener('beforeunload', (e) => {
    if (game.state === 'raid' || game.state === 'dying') { e.preventDefault(); e.returnValue = ''; }
  });
  document.addEventListener('fullscreenchange', () => {
    try {
      if (document.fullscreenElement) navigator.keyboard?.lock?.().catch(() => {});   // every key (Ctrl+1..9 tab switch, Ctrl+W/T/N…) goes to the game; Esc → browser exits fullscreen only on a long press
      else navigator.keyboard?.unlock?.();
    } catch (e) { /* unsupported */ }
  });
}

export async function enterFullscreen() {
  try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); return true; } catch (e) { return false; }
}

export const fullscreenHTML = () => `<div class="gz-set-row"><label><b>全画面モード</b><em>FULLSCREEN</em><small style="display:block;color:var(--gz-dim);font-size:10.5px">全画面中は Ctrl+数字・Ctrl+W などでタブが切り替わったり閉じたりしない（Chrome / Edge）。Esc 長押しで解除</small></label>
  <div style="display:flex;gap:8px"><button class="gz-btn" data-fullscreen>全画面にする<em>FULLSCREEN</em></button></div></div>`;

export function bindFullscreen(el) {
  el.addEventListener('click', (e) => { if (e.target.closest('[data-fullscreen]')) enterFullscreen(); });
}
