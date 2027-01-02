// ============================================================
// GREYZONE — item details on hover, on every screen (shop, traders, market, gunsmith, mailbox, tasks…).
// itemIcon() (src/ui/icons.js) tags each icon with data-tip-item="<id>". When the cursor rests for
// TIP_DELAY ms on an icon — or on a row / card that holds exactly one tagged icon — the full item tooltip
// (tooltipHTML, the same one the inventory shows) appears next to the cursor.
// Inventory grids ([data-uid]) and the raid log ([data-rd-tip]) keep their own instance tooltips.
// ============================================================
import { uiZoom } from './theme.js';
import { ITEMS } from '../items.js';
import { newItem } from '../inventory.js';
import { tooltipHTML, TIP_DELAY } from './inventory-ui.js';

const SKIP = '[data-uid], [data-rd-tip], .dc-row, .gz-tt, .gz-mc-show, .gz-mc-cell, input, textarea, select';      // .dc-row: the check before a raid; the tip of a new item would lie on the repair buttons and show full durability
const MAX_UP = 5;   // how far up from the cursor a row / card may be to count as "on" its single icon

/** Element under the cursor → item id (or ''). */
function itemAt(t) {
  if (!t?.closest || t.closest(SKIP)) return { id: '', host: null };
  let el = t;
  for (let i = 0; el && el !== document.body && i <= MAX_UP; i++, el = el.parentElement) {
    if (el.hasAttribute?.('data-tip-item')) return { id: el.getAttribute('data-tip-item'), host: el };
    const tagged = el.querySelectorAll?.('[data-tip-item]');
    if (!tagged || tagged.length > 1) break;
    if (tagged.length === 1) return tagged[0].closest(SKIP) || el.matches('.gz-panel, .gz-grid, section, main') ? { id: '', host: null } : { id: tagged[0].getAttribute('data-tip-item'), host: el };   // a whole panel / grid is not that item's card
  }
  return { id: '', host: null };
}

export function installHoverTip() {
  if (installHoverTip.done || typeof document === 'undefined') return;
  installHoverTip.done = true;
  const tt = document.createElement('div');
  tt.className = 'gz-tt gz-hover-tt';
  tt.style.zIndex = '100000';
  tt.style.pointerEvents = 'none';
  document.body.appendChild(tt);
  let cur = '', host = null, timer = 0, x = 0, y = 0, titled = [];

  const place = () => {
    if (!tt.classList.contains('gz-show')) return;
    const r = tt.getBoundingClientRect();
    let left = x + 18, top = y + 18;
    if (left + r.width > window.innerWidth - 8) left = x - r.width - 14;
    if (top + r.height > window.innerHeight - 8) top = window.innerHeight - r.height - 8;
    const Z = uiZoom(); tt.style.transform = `translate(${Math.max(8, left) / Z}px, ${Math.max(8, top) / Z}px)`;
  };
  // the browser's own title tooltip would pop up on top of ours: park it while ours is shown
  const parkTitles = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) if (e.hasAttribute('title')) { titled.push([e, e.getAttribute('title')]); e.removeAttribute('title'); } };
  const restoreTitles = () => { for (const [e, v] of titled) if (!e.hasAttribute('title')) e.setAttribute('title', v); titled = []; };
  const hide = () => { clearTimeout(timer); cur = ''; host = null; tt.classList.remove('gz-show'); restoreTitles(); };
  const show = (id, el) => {
    if (cur !== id || !el?.isConnected) return;
    try { tt.innerHTML = tooltipHTML(newItem(id)); } catch (e) { return; }
    parkTitles(el);
    tt.classList.add('gz-show');
    place();
  };

  document.addEventListener('pointerover', (e) => {
    x = e.clientX; y = e.clientY;
    const r = itemAt(e.target);
    if (r.id === cur && r.host === host) return;
    hide();
    if (!r.id || !ITEMS[r.id]) return;
    cur = r.id; host = r.host;
    timer = setTimeout(() => show(r.id, r.host), TIP_DELAY);
  }, true);
  document.addEventListener('pointermove', (e) => { x = e.clientX; y = e.clientY; place(); }, true);
  // a click (buy, equip, open…) usually re-renders the list: drop the tip so it never points at a stale row
  document.addEventListener('pointerdown', hide, true);
  document.addEventListener('wheel', hide, { capture: true, passive: true });
  window.addEventListener('blur', hide);
  document.addEventListener('pointerleave', hide);
  // the hovered row was re-rendered away
  setInterval(() => { if (host && !host.isConnected) hide(); }, 300);
}
