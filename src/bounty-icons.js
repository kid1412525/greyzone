// GREYZONE — inventory icons for the 賞金首の認識票 (src/bounty.js): a dog tag on a chain, with a red-gold "wanted" cross.
const tag = (c1, c2, mark) => () => `<svg class="gz-svg" viewBox="0 0 50 50" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="btg${mark}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
  <path d="M14 3 q11 -4 22 0" fill="none" stroke="#9a9a8a" stroke-width="1.6" stroke-dasharray="2 1.4"/>
  <rect x="12" y="10" width="26" height="34" rx="9" fill="url(#btg${mark})" stroke="#4a3208" stroke-width="1.6"/>
  <rect x="16" y="14" width="18" height="26" rx="6" fill="none" stroke="#4a3208" stroke-width="1" opacity=".6"/>
  <path d="M25 17 v14 M19 22 h12" stroke="#b01820" stroke-width="3" stroke-linecap="round"/>
  <circle cx="25" cy="36" r="2.2" fill="#b01820"/>
  <path d="M16 15 q4 -3 9 -3" fill="none" stroke="#fff6c8" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>
</svg>`;
export const BOUNTY_ICON = { bt_tag1: tag('#f0d070', '#a8801c', 1), bt_tag2: tag('#f8e080', '#c08c18', 2), bt_tag3: tag('#ff9a80', '#c8301c', 3) };
