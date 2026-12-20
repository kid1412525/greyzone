// GREYZONE — inventory icons for the ピッキングツール (src/lockpick.js): a tension wrench and a pick in a leather roll.
const set = (grip, steel, extra) => () => `<svg class="gz-svg" viewBox="0 0 50 50" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
  <rect x="6" y="28" width="38" height="15" rx="2.5" fill="${grip}" stroke="rgba(0,0,0,0.5)" stroke-width="1.2"/>
  <path d="M10 28 v15 M40 28 v15" stroke="rgba(0,0,0,0.35)" stroke-width="1"/>
  <rect x="21" y="34" width="8" height="3" rx="1" fill="${extra}"/>
  <path d="M15 28 L15 12 q0 -3 3 -3 h3" fill="none" stroke="${steel}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M26 28 L33 7 l2 1 l-4 7 l2 1 l-3 12" fill="${steel}" stroke="rgba(0,0,0,0.45)" stroke-width="0.9" stroke-linejoin="round"/>
  <circle cx="33.6" cy="7.6" r="1.1" fill="#fff" opacity=".7"/>
</svg>`;
export const LOCKPICK_ICON = { lockpick: set('#5a4a38', '#b8bec4', '#8a7a62'), lockpick_pro: set('#2e2a26', '#e4e8ec', '#d9b24a') };
