// ============================================================
// GREYZONE — 設定「ホイールの向きを反転」 (MacBook: the trackpad's natural scrolling reaches the page the other way round).
// While it is on, every real wheel event is stopped here and sent again with the opposite sign, so the scope, the raid inventory
// and every list turn together. Must be the first import of main.js: its listener has to run before all others.
// ============================================================
import { prefs, setPref, bindKey } from './settings.js';
import { BIND } from './input.js';

const scrolls = (n, y) => {
  const o = getComputedStyle(n)[y ? 'overflowY' : 'overflowX'];
  return (/(auto|scroll)/.test(o) || n === document.scrollingElement) && (y ? n.scrollHeight - n.clientHeight : n.scrollWidth - n.clientWidth) > 1;
};
/** What the browser would have done: the nearest box that can still move that way. */
function scrollFrom(t, dx, dy) {
  for (let n = t instanceof Element ? t : null; n; n = n.parentElement) {
    let moved = false;
    if (dy && scrolls(n, true)) { const a = n.scrollTop; n.scrollTop += dy; moved = n.scrollTop !== a; }
    if (dx && scrolls(n, false)) { const a = n.scrollLeft; n.scrollLeft += dx; moved = moved || n.scrollLeft !== a; }
    if (moved) return;
  }
}
window.addEventListener('wheel', (e) => {
  if (!prefs.wheelInvert || !e.isTrusted || e.ctrlKey) return;   // ctrl + wheel = pinch zoom of the browser
  e.preventDefault(); e.stopImmediatePropagation();
  const o = new WheelEvent('wheel', { bubbles: true, cancelable: true, composed: true, view: window, clientX: e.clientX, clientY: e.clientY, screenX: e.screenX, screenY: e.screenY,
    deltaX: -e.deltaX, deltaY: -e.deltaY, deltaMode: e.deltaMode, shiftKey: e.shiftKey, altKey: e.altKey, metaKey: e.metaKey, buttons: e.buttons });
  o.__gzW = true;
  if (!e.target.dispatchEvent(o)) return;
  const k = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
  scrollFrom(e.target, -e.deltaX * k, -e.deltaY * k);
}, { capture: true, passive: false });

/** The key 「ホイール反転の切替」 works in the hideout and in a raid. */
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.isComposing || e.ctrlKey || e.metaKey || !BIND.wheelInvert.includes(e.code)) return;
  if (e.target?.closest?.('input:not([type=range]):not([type=checkbox]), textarea, [contenteditable]')) return;
  setPref('wheelInvert', !prefs.wheelInvert);
  for (const r of document.querySelectorAll('[data-pref-seg="wheelInvert"]')) {
    for (const b of r.querySelectorAll('button')) b.classList.toggle('gz-active', (b.dataset.prefVal === 'true') === prefs.wheelInvert);
    const out = r.parentElement.querySelector('output'); if (out) out.textContent = prefs.wheelInvert ? 'ON' : 'OFF';
  }
  const msg = `ホイールの向き：${prefs.wheelInvert ? '反転' : '通常'}（[${bindKey('wheelInvert')}] で切替）`, g = window.game;
  if (g?.state === 'raid' && !g.inv?.isOpen) g.hud?.toast?.(msg, 'info'); else import('./ui/inventory-ui.js').then((m) => m.toast(msg, 'info'));
});
