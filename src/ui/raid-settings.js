// ============================================================
// GREYZONE — settings during a raid (pause menu → 設定).
// Reuses the hideout settings panel (hideout.settingsHTML + settings-ui.js) in an overlay;
// slider / quality events are forwarded to the hideout's own handlers so behaviour is identical.
// ============================================================
import { mountSettingsUI } from './settings-ui.js';

let shut = null;
/** The raid goes on behind the menu: when it ends (death, extraction), the settings go too. */
export const closeRaidSettings = () => shut?.();
export function openRaidSettings(game) {
  if (document.getElementById('raid-settings')) return;
  const hd = game.hideout;
  const el = document.createElement('div');
  el.id = 'raid-settings';
  const html = hd.settingsHTML();
  el.innerHTML = `<div class="rs-box gz-hideout"><div class="rs-head"><b>設定</b><em>SETTINGS — レイド中も変更できる</em><button data-rs-close>閉じる ✕ <small>Esc</small></button></div><div class="rs-body gz-hd-body">${html}</div></div>`;
  document.body.appendChild(el);
  const body = el.querySelector('.rs-body');
  body.querySelector('[data-reset]')?.closest('.gz-set-danger')?.remove();   // no profile reset mid-raid
  try { mountSettingsUI(body, game, (n) => hd.sfx(n)); } catch (e) { console.error(e); }
  const close = shut = () => { shut = null; el.remove(); window.removeEventListener('keydown', onKey, true); };
  const onKey = (e) => { if (e.key === 'Escape' && !e.target.closest?.('[data-kb]')) { e.preventDefault(); e.stopImmediatePropagation(); close(); } };
  window.addEventListener('keydown', onKey, true);
  el.addEventListener('input', (e) => hd.onInput(e, el));
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-rs-close]')) { close(); return; }
    if (e.target.closest('[data-q]')) hd.onClick(e, el);
  });
}
