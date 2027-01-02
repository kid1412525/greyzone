// ============================================================
// GREYZONE — inline SVG item icons (original artwork, pure strings).
// Each icon's viewBox matches the item's unrotated footprint aspect
// (50 units per cell) so it scales cleanly to any cell size.
// Fill uses currentColor; accents use the item's own colour.
// ============================================================
import { def, ITEMS } from '../items.js';
import { keyIconSVG } from '../keys.js';
import '../jackpot.js';   // register 新しい赤い戦利品 before any icon lookup
import { JACKPOT_ICON } from './jackpot-icons.js';
import '../collectibles.js';   // register コレクション品 before any icon lookup
import { COLLECT_ICON } from './collectible-icons.js';
import { LOCKPICK_ICON } from '../lockpick-icons.js';   // ピッキングツール
import { BOUNTY_ICON } from '../bounty-icons.js';   // 賞金首の認識票
import { caseIconSVG } from '../keycase.js';   // key cases
import { boxIconSVG } from '../stash-box.js';   // stash boxes
import { throwIcon } from './throw-icons.js';
import { hasProp } from '../item-props.js';
import { weaponThumbIcon } from './weapon-thumbs.js';   // rendered 3D thumbnails (falls back to the SVG)

const svg = (w, h, body, extra = '') =>
  `<svg class="gz-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" ${extra}>${body}</svg>`;

const C = 'currentColor';
const SHADE = 'rgba(0,0,0,0.38)';
const GUARD = (d) => `<path d="${d}" fill="none" stroke="${C}" stroke-width="2.2" stroke-linecap="round"/>`;

// ---------------- weapons ----------------
const WEAPON = {
  pistol: () => svg(100, 50, `
    <path d="M20 24 h15 l-7 22 q-1 2 -3 2 h-11 q-2 0 -1.6 -2 z"/>
    <path d="M17 20 h68 v5 h-44 l-3 3 h-21 z"/>
    <path d="M12 9 h74 l3 3 v8 h-77 z"/>
    <rect x="14" y="6.5" width="5" height="3"/><rect x="83" y="6.5" width="3" height="3"/>
    <path d="M30 12 h22" stroke="${SHADE}" stroke-width="1.2"/><path d="M14 12 v6 M17 12 v6 M20 12 v6" stroke="${SHADE}" stroke-width="1"/>
    ${GUARD('M36 26 h10 q3 0 3 3 v2 q0 4 -4 4 h-7')}
    <path d="M40 26 v5" stroke="${C}" stroke-width="1.6"/>`),
  smg: () => svg(150, 100, `
    <path d="M3 34 L31 36 L31 51 L12 59 L3 59 Z"/>
    <path d="M8 40 L26 41 L26 48 L12 53 Z" fill="${SHADE}"/>
    <path d="M30 32 h78 v20 h-78 z"/>
    <path d="M40 27 h58 v5 h-58 z"/>
    <path d="M44 27 v5 M50 27 v5 M56 27 v5 M62 27 v5 M68 27 v5 M74 27 v5 M80 27 v5 M86 27 v5 M92 27 v5" stroke="${SHADE}" stroke-width="1.4"/>
    <path d="M108 35 h19 v12 h-19 z"/><path d="M112 38 h11 M112 41 h11 M112 44 h11" stroke="${SHADE}" stroke-width="1"/>
    <path d="M127 38.5 h17 v5.5 h-17 z"/><rect x="117" y="29" width="4" height="6"/>
    <path d="M50 52 h13 l-4 25 q-1 2 -3 2 h-9 q-2 0 -1.5 -2 z"/>
    <path d="M80 52 h11 l3 33 h-11 z"/>
    ${GUARD('M63 53 h11 v7 q0 3 -3 3 h-8')}
    <path d="M36 38 h20" stroke="${SHADE}" stroke-width="2"/>`),
  // 紅蜂 (w_kb, glb smg_kb) bullpup PDW: translucent top magazine over the receiver, grip forward of the butt
  smg_kb: () => svg(150, 100, `
    <path d="M8 30 Q8 26 12 26 H34 V34 H116 Q124 34 124 42 V54 Q124 60 118 60 H104 L100 64 H44 L40 80 H14 Q8 80 8 74 Z"/>
    <path d="M12 30 v46" stroke="${SHADE}" stroke-width="3"/>
    <rect x="36" y="22" width="72" height="12" rx="2" fill="rgba(150,48,56,0.55)" stroke="${C}" stroke-width="2"/>
    <path d="M42 28 h60" stroke="#c2a45c" stroke-width="5" stroke-dasharray="1.6 1.4"/>
    <path d="M96 22 V12 Q96 10 98 10 H112 Q114 10 114 12 V34 H96 Z"/>
    <rect x="99" y="13" width="12" height="8" rx="1" fill="rgba(255,110,110,0.35)"/>
    <path d="M124 44 h12 v8 h-12 z"/><path d="M136 45 h8 v6 h-8 z"/>
    <path d="M78 60 h13 l5 26 h-13 z"/>
    ${GUARD('M62 62 v6 q0 4 4 4 h12')}
    <path d="M46 46 h40" stroke="#e8323c" stroke-width="2.4"/>
    <path d="M22 50 l2 -3.4 h4 l2 3.4 l-2 3.4 h-4 Z M28 56 l2 -3.4 h4 l2 3.4 l-2 3.4 h-4 Z" fill="#e8323c"/>`),
  rifle: () => svg(200, 100, `
    <path d="M2 41 L42 38 L42 57 L20 61 L7 68 L2 68 Z"/>
    <path d="M7 46 L34 44 L34 52 L14 56 Z" fill="${SHADE}"/>
    <path d="M42 36 h76 v21 h-76 z"/>
    <path d="M48 31 h70 v5 h-70 z"/>
    <path d="M66 20 h24 v11 h-24 z"/><circle cx="70" cy="25.5" r="3" fill="${SHADE}"/>
    <path d="M118 37 h50 v17 h-50 z"/>
    <path d="M124 41 h6 M134 41 h6 M144 41 h6 M154 41 h6 M124 49 h6 M134 49 h6 M144 49 h6 M154 49 h6" stroke="${SHADE}" stroke-width="2"/>
    <rect x="160" y="28" width="4" height="9"/>
    <path d="M168 42 h20 v5 h-20 z"/><path d="M187 40 h9 v9 h-9 z"/>
    <path d="M62 57 h13 l-5 26 q-1 2 -3 2 h-9 q-2 0 -1.5 -2 z"/>
    <path d="M91 57 h16 l7 30 q0.5 2 -1.5 2.5 l-12 2 z"/>
    ${GUARD('M75 58 h12 v7 q0 3 -3 3 h-9')}
    <path d="M48 42 h12" stroke="${SHADE}" stroke-width="2.4"/>`),
  shotgun: () => svg(200, 50, `
    <path d="M2 19 L46 14 L46 28 L26 31 L6 41 L2 41 Z"/>
    <path d="M8 24 L38 20 L38 25 L14 30 Z" fill="${SHADE}"/>
    <path d="M46 12 h42 v17 h-42 z"/>
    <path d="M54 16 h22" stroke="${SHADE}" stroke-width="2"/>
    <path d="M88 13 h108 v5 h-108 z"/>
    <path d="M88 20 h82 v5 h-82 z"/>
    <rect x="110" y="18" width="42" height="13" rx="2"/>
    <path d="M115 19 v11 M120 19 v11 M125 19 v11 M130 19 v11 M135 19 v11 M140 19 v11 M145 19 v11" stroke="${SHADE}" stroke-width="1.6"/>
    <rect x="191" y="10" width="3" height="3"/>
    <path d="M44 28 h10 l-5 12 h-8 z"/>
    ${GUARD('M54 29 h11 v4 q0 3 -3 3 h-8')}`),
  dmr: () => svg(250, 100, `
    <path d="M2 39 L20 37 L23 32 L52 32 L55 37 L56 59 L30 62 L8 70 L2 70 Z"/>
    <path d="M8 44 L46 41 L46 53 L16 59 Z" fill="${SHADE}"/>
    <path d="M54 38 h80 v21 h-80 z"/>
    <path d="M60 18 h12 v14 h-12 z"/><path d="M72 22 h58 v8 h-58 z"/><path d="M130 17 l20 -2 v20 l-20 -2 z"/>
    <rect x="93" y="14" width="9" height="8"/><rect x="80" y="30" width="6" height="8"/><rect x="114" y="30" width="6" height="8"/>
    <path d="M74 26 h54" stroke="${SHADE}" stroke-width="1.2"/>
    <path d="M134 39 h54 v17 h-54 z"/>
    <path d="M140 47 h42" stroke="${SHADE}" stroke-width="3"/>
    <path d="M188 44 h50 v5 h-50 z"/><path d="M232 40.5 h14 v12 h-14 z"/><path d="M236 42 v9 M241 42 v9" stroke="${SHADE}" stroke-width="1.4"/>
    <path d="M74 59 h13 l-5 26 q-1 2 -3 2 h-9 q-2 0 -1.5 -2 z"/>
    <path d="M102 59 h18 v19 h-18 z"/>
    ${GUARD('M87 60 h11 v7 q0 3 -3 3 h-8')}`),
  // ---- per-model icons (looked up by d.model before d.cls)
  revolver: () => svg(100, 50, `
    <path d="M13 24 h16 l-4 19 q-1 3 -4 3 h-9 q-3 0 -2.5 -3 z" fill="#6b4428"/>
    <path d="M17 28 l-2 12" stroke="${SHADE}" stroke-width="1.5"/>
    <path d="M12 14 h20 v14 h-16 l-4 -4 z"/>
    <path d="M12 14 l-4 -5 h4 l5 5 z"/>
    <rect x="30" y="12" width="20" height="16" rx="3"/>
    <path d="M34 13 v14 M40 13 v14 M46 13 v14" stroke="${SHADE}" stroke-width="1.6"/>
    <path d="M48 13 h44 v7 h-44 z"/><path d="M48 20 h40 v5 h-40 z"/>
    <path d="M54 16.5 h30" stroke="${SHADE}" stroke-width="1"/>
    <rect x="88" y="9.5" width="3" height="3.5"/>
    ${GUARD('M30 28 h9 q3 0 3 3 v1 q0 4 -4 4 h-6')}`),
  pdw: () => svg(100, 100, `
    <path d="M4 37 L22 36 L22 41 L10 42 L10 57 L4 57 Z"/>
    <path d="M6 44 L8 44 L8 55 L6 55 Z" fill="${SHADE}"/>
    <path d="M22 32 h52 v18 h-52 z"/>
    <path d="M30 27 h36 v5 h-36 z"/><path d="M34 27 v5 M40 27 v5 M46 27 v5 M52 27 v5 M58 27 v5" stroke="${SHADE}" stroke-width="1.2"/>
    <rect x="66" y="22" width="4" height="5"/><rect x="28" y="23" width="5" height="4"/>
    <path d="M74 35 h14 v12 h-14 z"/><path d="M88 38.5 h8 v5 h-8 z"/>
    <path d="M38 50 h13 l-2 18 h-13 z"/>
    <path d="M37 68 h12 l1 22 h-12 z"/>
    ${GUARD('M51 51 h10 v6 q0 3 -3 3 h-7')}
    <path d="M28 38 h14" stroke="${SHADE}" stroke-width="2"/>`),
  battle: () => svg(250, 100, `
    <path d="M2 40 L50 37 L50 58 L26 62 L8 70 L2 70 Z"/>
    <path d="M8 46 L42 43 L42 52 L16 57 Z" fill="${SHADE}"/>
    <path d="M50 35 h80 v22 h-80 z"/>
    <path d="M58 30 h70 v5 h-70 z"/>
    <rect x="56" y="23" width="7" height="7"/>
    <path d="M130 36 h60 v18 h-60 z"/>
    <path d="M136 41 h8 M150 41 h8 M164 41 h8 M136 49 h8 M150 49 h8 M164 49 h8" stroke="${SHADE}" stroke-width="2"/>
    <path d="M196 28 h5 v13 h-5 z"/>
    <path d="M190 41 h36 v6 h-36 z"/><path d="M226 39 h14 v10 h-14 z"/><path d="M231 39 v10 M236 39 v10" stroke="${SHADE}" stroke-width="1.4"/>
    <path d="M70 57 h13 l-5 26 q-1 2 -3 2 h-9 q-2 0 -1.5 -2 z"/>
    <path d="M100 57 h18 l3 24 h-18 z"/>
    ${GUARD('M83 58 h12 v7 q0 3 -3 3 h-9')}
    <path d="M56 42 h14" stroke="${SHADE}" stroke-width="2.4"/>`),
  sniper: () => svg(250, 100, `
    <path d="M2 38 L24 36 L30 44 L58 42 L58 58 L34 60 L10 70 L2 70 Z"/>
    <path d="M10 46 L26 45 L30 52 L16 58 Z" fill="${SHADE}"/>
    <path d="M58 40 h56 v16 h-56 z"/>
    <path d="M114 42 h62 v14 h-62 z"/>
    <path d="M120 49 h50" stroke="${SHADE}" stroke-width="2.5"/>
    <path d="M176 45 h56 v6 h-56 z"/><path d="M232 43 h14 v10 h-14 z"/><path d="M237 43 v10 M241 43 v10" stroke="${SHADE}" stroke-width="1.4"/>
    <path d="M64 22 h10 v14 h-10 z"/><path d="M74 25 h56 v8 h-56 z"/><path d="M130 19 l20 -2 v24 l-20 -2 z"/><rect x="96" y="17" width="8" height="8"/><rect x="82" y="33" width="6" height="7"/><rect x="116" y="33" width="6" height="7"/>
    <path d="M86 47 h12 l4 9" stroke="${C}" stroke-width="3" fill="none"/><circle cx="103" cy="58" r="3.5"/>
    <path d="M60 56 h12 l-4 22 q-1 2 -3 2 h-8 q-2 0 -1.5 -2 z"/>
    <path d="M90 56 h16 v9 h-16 z"/>
    ${GUARD('M72 56 h12 v6 q0 3 -3 3 h-9')}`),
  lmg: () => svg(250, 100, `
    <path d="M2 38 L48 36 L48 58 L24 62 L8 72 L2 72 Z"/>
    <path d="M8 45 L40 43 L40 53 L16 58 Z" fill="${SHADE}"/>
    <path d="M48 32 h82 v26 h-82 z"/>
    <path d="M56 25 h56 v7 h-56 z"/><path d="M60 21 h48 v4 h-48 z"/>
    <path d="M64 21 v4 M70 21 v4 M76 21 v4 M82 21 v4 M88 21 v4 M94 21 v4 M100 21 v4" stroke="${SHADE}" stroke-width="1.2"/>
    <rect x="58" y="14" width="5" height="7"/>
    <path d="M130 35 h52 v20 h-52 z"/>
    <path d="M136 41 h8 M150 41 h8 M164 41 h8 M136 49 h8 M150 49 h8 M164 49 h8" stroke="${SHADE}" stroke-width="2"/>
    <path d="M140 35 v-8 h24 v8" fill="none" stroke="${C}" stroke-width="3"/>
    <path d="M182 41 h46 v7 h-46 z"/><path d="M228 39.5 h14 v10 h-14 z"/>
    <path d="M206 28 h5 v13 h-5 z"/>
    <path d="M186 51 L228 54 M186 51 L226 57" stroke="${C}" stroke-width="2"/>
    <path d="M66 58 h13 l-5 24 q-1 2 -3 2 h-9 q-2 0 -1.5 -2 z"/>
    <rect x="92" y="58" width="34" height="28" rx="2"/>
    <path d="M92 66 h34" stroke="${SHADE}" stroke-width="2.5"/><path d="M98 72 h22 M98 77 h22" stroke="${SHADE}" stroke-width="1.2"/>
    ${GUARD('M79 59 h11 v6 q0 3 -3 3 h-8')}`),
  autoshot: () => svg(200, 100, `
    <path d="M2 40 L44 37 L44 56 L22 60 L7 68 L2 68 Z"/>
    <path d="M7 46 L36 43 L36 51 L14 56 Z" fill="${SHADE}"/>
    <path d="M44 34 h70 v22 h-70 z"/>
    <path d="M50 29 h60 v5 h-60 z"/>
    <rect x="50" y="21" width="7" height="8"/>
    <path d="M114 35 h80 v8 h-80 z"/>
    <path d="M114 43 h50 v12 h-50 z"/>
    <path d="M120 49 h38" stroke="${SHADE}" stroke-width="2.5"/>
    <rect x="188" y="30" width="3" height="5"/>
    <path d="M60 56 h13 l-5 26 q-1 2 -3 2 h-9 q-2 0 -1.5 -2 z"/>
    <path d="M88 56 h16 l4 26 h-16 z"/>
    ${GUARD('M73 57 h11 v6 q0 3 -3 3 h-8')}
    <path d="M52 42 h14" stroke="${SHADE}" stroke-width="2.4"/>`),
};

// ---------------- ammo ----------------
function ammoIcon(d) {
  const tip = d.color || '#b08d3c';
  if (d.caliber === '12g') {
    const shell = (x, y) => `<g transform="translate(${x} ${y})">
      <rect x="0" y="0" width="11" height="26" rx="1.5" fill="${tip}"/>
      <path d="M1.5 3 v20" stroke="rgba(255,255,255,0.18)" stroke-width="1.5"/>
      <rect x="-0.8" y="24" width="12.6" height="8" rx="1" fill="#b89a55"/>
      <rect x="-0.8" y="31" width="12.6" height="2" fill="#6d5a2e"/>${SHELL_MARK[d.mark]?.() || ''}</g>`;
    return svg(50, 50, shell(6, 11) + shell(20, 7) + shell(34, 13));
  }
  if (d.caliber === '6.8') {   // bottlenecked rifle cartridge: long, necked case
    const head68 = (CART_TIP[d.mark] || CART_TIP.std)(tip);
    const rc = (x, y) => `<g transform="translate(${x} ${y}) scale(0.88)">
      <g transform="translate(0 -2)">${head68}</g>
      <rect x="0" y="11" width="8" height="8" fill="#c2a45c"/>
      <path d="M0 18 L-1.6 24 V43 H9.6 V24 L8 18 Z" fill="#c2a45c"/>
      <path d="M1.4 20 v21" stroke="rgba(255,255,255,0.28)" stroke-width="1.2"/>
      <rect x="-1.6" y="40" width="11.2" height="3.6" fill="#7d6834"/><rect x="-1.6" y="24" width="11.2" height="1.4" fill="rgba(0,0,0,0.3)"/></g>`;
    return svg(50, 50, rc(9, 8) + rc(21, 5) + rc(33, 9));
  }
  if (d.caliber === '4.7') {   // small bottlenecked PDW cartridge: slim needle bullet on a short necked case
    const hyb = d.rarity === 'legendary', ap = d.mark === 'ap2';
    const pc = (x, y) => `<g transform="translate(${x} ${y})">
      <path d="M2.1 12 Q2.1 2 4 -7 Q5.9 2 5.9 12 Z" fill="${tip}"/>${ap ? '<rect x="2.3" y="7" width="3.4" height="1.8" fill="#c8402e"/>' : ''}
      <rect x="2.1" y="11" width="3.8" height="4" fill="#c2a45c"/>
      <path d="M2.1 14.5 L0 18 V36 H8 V18 L5.9 14.5 Z" fill="#c2a45c"/>${hyb ? '<rect x="0" y="27" width="8" height="9" fill="#9aa0a6"/>' : ''}
      <path d="M1.3 19 v15" stroke="rgba(255,255,255,0.28)" stroke-width="1.1"/>
      <rect x="-0.4" y="35" width="8.8" height="2.6" fill="#7d6834"/><rect x="0" y="18" width="8" height="1.2" fill="rgba(0,0,0,0.3)"/></g>`;
    return svg(50, 50, pc(10, 8) + pc(21, 5) + pc(32, 9));
  }
  const big = { '8.4': 1.24, '7.62': 1.12, '5.56': 1.0, '11m': 0.95 }[d.caliber] || 0.82;
  const head = (CART_TIP[d.mark] || CART_TIP.std)(tip);
  const caseCol = d.mark === 'sub' ? '#9a9ea2' : '#c2a45c', rimCol = d.mark === 'sub' ? '#5d6164' : '#7d6834';
  const cart = (x, y) => `<g transform="translate(${x} ${y}) scale(${big})">
    ${head}
    <rect x="0" y="12" width="8" height="22" rx="0.8" fill="${caseCol}"/>
    <path d="M1.4 14 v18" stroke="rgba(255,255,255,0.28)" stroke-width="1.2"/>
    <rect x="-0.5" y="33" width="9" height="3" fill="${rimCol}"/>${d.mark === 'tracer' ? `<rect x="0" y="29" width="8" height="2.2" fill="${tip}"/>` : ''}</g>`;
  return svg(50, 50, cart(8, 9) + cart(21, 5) + cart(34, 10));
}
// bullet head variants (local cartridge coords: case top at y 12, width 8)
const CART_TIP = {
  std: (c) => `<path d="M0 13 Q0 3 4 -3 Q8 3 8 13 Z" fill="${c}"/>`,
  // hollow point: blunt jacket with a dark cavity
  hp: (c) => `<path d="M0 13 Q0 4 2 0.5 H6 Q8 4 8 13 Z" fill="${c}"/><ellipse cx="4" cy="1" rx="1.9" ry="1" fill="#2a1a10"/><path d="M2.6 1.6 l-0.6 3 M5.4 1.6 l0.6 3" stroke="#2a1a10" stroke-width="0.6"/>`,
  // soft point: copper jacket with exposed lead nose (item colour)
  sp: (c) => `<path d="M0 13 Q0 3 4 -3 Q8 3 8 13 Z" fill="#b8743c"/><path d="M1.6 2.4 Q4 -6 6.4 2.4 Q4 3.6 1.6 2.4 Z" fill="${c}"/>`,
  // subsonic: long heavy coated bullet with a cannelure
  sub: (c) => `<path d="M0 13 Q0 0 4 -7 Q8 0 8 13 Z" fill="${c}"/><rect x="0" y="9" width="8" height="1.4" fill="rgba(0,0,0,0.45)"/>`,
  // tracer: copper bullet with a painted nose (item colour; base band drawn on the case)
  tracer: (c) => `<path d="M0 13 Q0 3 4 -3 Q8 3 8 13 Z" fill="#b8743c"/><path d="M2 1.6 Q4 -5 6 1.6 Z" fill="${c}"/>`,
  // match grade: long polished boat-tail bullet with a coloured lot band
  match: (c) => `<path d="M0 13 Q0 0 4 -7 Q8 0 8 13 Z" fill="#c98a4a"/><path d="M2.4 -1 Q4 -6 5.6 -1" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="0.8"/><rect x="0" y="9" width="8" height="2" fill="${c}"/>`,
  // premium AP: black penetrator tip with a red identification ring
  ap2: (c) => `<path d="M0 13 Q0 3 4 -3 Q8 3 8 13 Z" fill="${c}"/><rect x="0.4" y="7" width="7.2" height="2.2" fill="#c8402e"/><path d="M2.2 4 Q4 -1.5 5.8 4" fill="none" stroke="rgba(255,255,255,0.25)" stroke-width="0.7"/>`,
};
// shotgun shell overlays (local shell coords: hull 11×26)
const SHELL_MARK = {
  bird: () => [[3, 6], [7, 9], [4, 13], [8, 15], [3, 19], [7, 21]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.2" fill="rgba(0,0,0,0.4)"/>`).join(''),
  fl: () => `<path d="M3 1 v-7 M5.5 1 v-8 M8 1 v-7" stroke="#cfd4d8" stroke-width="1.1"/><path d="M2 -6 l1 -2 l1 2 M4.5 -7 l1 -2 l1 2 M7 -6 l1 -2 l1 2" fill="#cfd4d8"/>`,
  sabot: () => `<path d="M1.5 0.5 Q5.5 -9 9.5 0.5 Z" fill="#9aa0a6"/><path d="M0 9 h11" stroke="#d9a441" stroke-width="1.6"/>`,
};

// ---------------- gear ----------------
function armorIcon(d) {
  if (ARMOR_LOOK[d.look]) return svg(150, 150, `<g transform="translate(25 18)">${ARMOR_LOOK[d.look](d)}</g>`);
  const heavy = d.armorClass >= 5;
  return svg(150, 150, `<g transform="translate(25 18)">
    <path d="M18 4 L34 2 L50 22 L66 2 L82 4 L86 30 L92 104 Q92 112 84 112 L16 112 Q8 112 8 104 L14 30 Z"/>
    <path d="M30 36 h40 v34 h-40 z" fill="${SHADE}"/>
    <path d="M16 80 h20 v24 h-20 z M40 80 h20 v24 h-20 z M64 80 h20 v24 h-20 z" fill="${SHADE}"/>
    <path d="M16 86 h20 M40 86 h20 M64 86 h20" stroke="rgba(255,255,255,0.12)" stroke-width="2"/>
    ${heavy ? '<path d="M0 30 L14 30 L12 60 L2 56 Z M100 30 L86 30 L88 60 L98 56 Z"/>' : ''}
    <path d="M22 8 L32 30 M78 8 L68 30" stroke="${SHADE}" stroke-width="3"/></g>`);
}

function helmetIcon(d) {
  const visor = d.id === 'hm_heavy';
  return svg(100, 100, `
    <path d="M12 64 Q10 22 50 18 Q90 22 88 64 L88 70 L76 70 L72 60 L28 60 L24 70 L12 70 Z"/>
    <path d="M20 46 Q50 34 80 46" stroke="${SHADE}" stroke-width="3" fill="none"/>
    <rect x="44" y="20" width="12" height="9" fill="${SHADE}"/>
    <path d="M14 56 h10 v10 h-10 z M76 56 h10 v10 h-10 z" fill="${SHADE}"/>
    ${visor ? `<path d="M22 58 L78 58 L74 86 Q50 94 26 86 Z" fill="rgba(140,170,170,0.45)" stroke="${C}" stroke-width="2.5"/>` : ''}
    ${d.nvg ? `<path d="M42 22 h16 v8 h-16 z" fill="${SHADE}"/><path d="M47 30 v10 h6 v-10" fill="${SHADE}"/><rect x="38" y="40" width="24" height="16" rx="3"/><circle cx="50" cy="56" r="8" fill="${SHADE}"/><circle cx="50" cy="56" r="5" fill="rgba(90,220,110,0.75)"/>` : ''}`);
}

function backpackIcon(d) {
  if (BAG_LOOK[d.look]) return fitIcon(d, ...BAG_LOOK[d.look](d));
  const w = d.w * 50, h = d.h * 50;
  const s = Math.min(w, h) / 100;
  return svg(w, h, `<g transform="translate(${(w - 100 * s) / 2} ${(h - 100 * s) / 2}) scale(${s})">
    <path d="M40 6 q10 -6 20 0 v6 h-4 v-3 q-6 -3 -12 0 v3 h-4 z"/>
    <path d="M24 20 Q24 10 34 10 H66 Q76 10 76 20 V88 Q76 94 70 94 H30 Q24 94 24 88 Z"/>
    <path d="M30 22 H70 V36 Q50 42 30 36 Z" fill="${SHADE}"/>
    <rect x="32" y="52" width="36" height="30" rx="3" fill="${SHADE}"/>
    <path d="M32 60 H68" stroke="rgba(255,255,255,0.14)" stroke-width="2"/>
    <path d="M16 30 h8 v50 h-8 z M76 30 h8 v50 h-8 z"/>
    <path d="M40 46 v8 M60 46 v8" stroke="${C}" stroke-width="3"/></g>`);
}

function rigIcon(d) {
  if (RIG_LOOK[d.look]) return fitIcon(d, ...RIG_LOOK[d.look](d));
  const w = d.w * 50, h = d.h * 50;
  const s = Math.min(w, h) / 100;
  const armored = !!d.armorClass;
  const chest = d.gh >= 2 || d.look === 'vest';
  const pouches = d.gw >= 5 ? 4 : d.gh >= 2 ? 3 : 2;
  let p = '';
  const pw = 70 / pouches;
  const rows = d.gw >= 6 && d.gh >= 2 ? [[40, 21], [63, 21]] : [[chest ? 44 : 36, chest ? 30 : 26]];   // big rigs: two tiers of pouches
  for (const [ry, rh] of rows) for (let i = 0; i < pouches; i++) p += `<rect x="${15 + i * pw + 1.5}" y="${ry}" width="${pw - 3}" height="${rh}" rx="2" fill="${SHADE}"/><path d="M${15 + i * pw + 3} ${ry + 6} h${pw - 6}" stroke="rgba(255,255,255,0.14)" stroke-width="2"/>`;
  const heavyPlate = d.armorClass >= 4
    ? `<path d="M12 30 L24 8 L30 34 Z M88 30 L76 8 L70 34 Z"/><rect x="27" y="24" width="46" height="16" fill="rgba(0,0,0,0.55)"/><path d="M31 28 h1 M68 28 h1 M31 36 h1 M68 36 h1" stroke="rgba(255,255,255,0.35)" stroke-width="2"/>`
    : armored ? '<rect x="30" y="26" width="40" height="14" fill="rgba(0,0,0,0.5)"/>' : '';
  const body = chest
    ? `<path d="M26 6 h10 l6 18 h16 l6 -18 h10 l6 30 v46 q0 6 -6 6 h-54 q-6 0 -6 -6 v-46 z"/>${heavyPlate}`
    : `<path d="M6 32 h88 v40 q0 4 -4 4 h-80 q-4 0 -4 -4 z"/><rect x="2" y="44" width="96" height="8" fill="${SHADE}"/>`;
  return svg(w, h, `<g transform="translate(${(w - 100 * s) / 2} ${(h - 100 * s) / 2}) scale(${s})">${body}${p}</g>`);
}

// ---- gear look variants (items.js `look`) ----
/** Fit a drawing made in a BW×BH box into the item's footprint (50 units per cell). */
function fitIcon(d, BW, BH, body) {
  const w = d.w * 50, h = d.h * 50, s = Math.min(w / BW, h / BH);
  return svg(w, h, `<g transform="translate(${((w - BW * s) / 2).toFixed(2)} ${((h - BH * s) / 2).toFixed(2)}) scale(${s.toFixed(4)})">${body}</g>`);
}
const HI = 'rgba(255,255,255,0.14)';
const CARRIER = (accent) => `
    <path d="M0 56 h18 v30 h-18 z M82 56 h18 v30 h-18 z"/>
    <path d="M3 62 h12 M3 70 h12 M3 78 h12 M85 62 h12 M85 70 h12 M85 78 h12" stroke="${SHADE}" stroke-width="2"/>
    <path d="M20 6 h14 l4 16 h24 l4 -16 h14 l2 24 v66 q0 8 -8 8 h-52 q-8 0 -8 -8 v-66 z"/>
    <rect x="26" y="30" width="48" height="66" rx="4" fill="none" stroke="${SHADE}" stroke-width="3"/>
    <rect x="36" y="34" width="28" height="14" rx="2" fill="${SHADE}"/>
    <path d="M30 56 h12 v24 h-12 z M44 56 h12 v24 h-12 z M58 56 h12 v24 h-12 z" fill="${SHADE}"/>
    <path d="M30 62 h12 M44 62 h12 M58 62 h12" stroke="${HI}" stroke-width="2"/>
    ${accent ? `<path d="M26 27 h48" stroke="${accent}" stroke-width="2.5"/><rect x="65" y="36" width="7" height="7" fill="${accent}" opacity="0.85"/><path d="M28 98 h44" stroke="${accent}" stroke-width="1.5" opacity="0.7"/>` : ''}`;
const ARMOR_LOOK = {
  // slim concealable vest: no plates, elastic side band, velcro seam
  inner: () => `
    <path d="M26 8 L38 6 L50 20 L62 6 L74 8 L76 30 L80 98 Q80 106 72 106 L28 106 Q20 106 20 98 L24 30 Z"/>
    <path d="M21 66 h58 v10 h-58 z" fill="${SHADE}"/>
    <path d="M50 26 v78" stroke="${SHADE}" stroke-width="1.6" stroke-dasharray="3 3"/>
    <path d="M30 10 L36 28 M70 10 L64 28" stroke="${SHADE}" stroke-width="2"/>`,
  carrier: () => CARRIER(''),
  elite: () => CARRIER('#d9a441'),
  // full bomb-suit style protection: collar, shoulder pads, arm guards, groin flap
  suit: () => `
    <path d="M18 4 L34 2 L50 22 L66 2 L82 4 L86 30 L92 104 Q92 112 84 112 L16 112 Q8 112 8 104 L14 30 Z"/>
    <path d="M28 -6 Q50 -14 72 -6 L70 8 Q50 0 30 8 Z"/>
    <path d="M-6 30 Q-4 10 18 6 L16 58 L-4 54 Z M106 30 Q104 10 82 6 L84 58 L104 54 Z"/>
    <path d="M-4 60 h16 v34 h-16 z M88 60 h16 v34 h-16 z"/>
    <path d="M-4 70 h16 M-4 80 h16 M88 70 h16 M88 80 h16" stroke="${SHADE}" stroke-width="2"/>
    <path d="M32 112 h36 v14 q-18 10 -36 0 z"/>
    <path d="M26 32 h48 v70 h-48 z" fill="${SHADE}"/>
    <path d="M26 55 h48 M26 78 h48" stroke="${HI}" stroke-width="2"/>`,
};
const BAG_LOOK = {
  // waist sling: horizontal pouch on a belt
  waist: () => [100, 50, `
    <path d="M0 20 h100 v6 h-100 z"/>
    <path d="M16 10 Q16 4 24 4 H76 Q84 4 84 10 V40 Q84 46 76 46 H24 Q16 46 16 40 Z"/>
    <path d="M22 14 Q50 9 78 14" stroke="${SHADE}" stroke-width="2.5" fill="none"/>
    <rect x="28" y="22" width="44" height="18" rx="3" fill="${SHADE}"/>
    <rect x="88" y="17" width="10" height="12" rx="1.5" fill="${SHADE}"/>`],
  // narrow roll-top
  roll: () => [100, 150, `
    <path d="M26 8 H74 Q80 8 80 14 V24 H20 V14 Q20 8 26 8 Z"/>
    <path d="M22 30 H78 V136 Q78 144 70 144 H30 Q22 144 22 136 Z"/>
    <path d="M20 25 h60 v4 h-60 z" fill="${SHADE}"/>
    <path d="M34 4 v40 M66 4 v40" stroke="${SHADE}" stroke-width="4"/>
    <rect x="30" y="40" width="8" height="8" fill="${SHADE}"/><rect x="62" y="40" width="8" height="8" fill="${SHADE}"/>
    <rect x="30" y="80" width="40" height="46" rx="3" fill="${SHADE}"/>
    <path d="M30 88 H70" stroke="${HI}" stroke-width="2"/>
    <path d="M12 40 h9 v80 h-9 z M79 40 h9 v80 h-9 z"/>`],
  // wide assault pack with MOLLE rows
  assault: () => [100, 100, `
    <path d="M40 4 q10 -5 20 0 v6 h-4 v-3 q-6 -3 -12 0 v3 h-4 z"/>
    <path d="M16 18 Q16 10 26 10 H74 Q84 10 84 18 V86 Q84 94 76 94 H24 Q16 94 16 86 Z"/>
    <path d="M24 22 H76 M24 29 H76 M24 36 H76" stroke="${SHADE}" stroke-width="2.4"/>
    <path d="M32 22 v14 M44 22 v14 M56 22 v14 M68 22 v14" stroke="${SHADE}" stroke-width="1.2"/>
    <rect x="26" y="46" width="48" height="38" rx="3" fill="${SHADE}"/>
    <path d="M26 54 H74" stroke="${HI}" stroke-width="2"/>
    <path d="M8 42 h8 v8 h-8 z M84 42 h8 v8 h-8 z M8 70 h8 v8 h-8 z M84 70 h8 v8 h-8 z"/>`],
  // tall raid pack: lid, side pockets, two front pockets
  raid: () => [100, 133, `
    <path d="M24 6 Q50 -2 76 6 L80 26 H20 Z"/>
    <path d="M18 28 H82 V120 Q82 130 72 130 H28 Q18 130 18 120 Z"/>
    <path d="M22 26 H78" stroke="${SHADE}" stroke-width="3"/>
    <path d="M5 58 h13 v52 h-13 z M82 58 h13 v52 h-13 z"/>
    <path d="M5 70 h13 M82 70 h13" stroke="${SHADE}" stroke-width="2"/>
    <rect x="28" y="38" width="44" height="30" rx="3" fill="${SHADE}"/>
    <rect x="28" y="76" width="44" height="42" rx="3" fill="${SHADE}"/>
    <path d="M28 46 H72 M28 84 H72" stroke="${HI}" stroke-width="2"/>
    <path d="M18 72 H82" stroke="${SHADE}" stroke-width="3.5"/>`],
  // carbon hard-shell pack: moulded shell, diagonal ribs, compression straps
  carbon: () => [100, 150, `
    <path d="M22 8 Q50 -2 78 8 L86 30 V132 Q86 146 72 146 H28 Q14 146 14 132 V30 Z"/>
    <path d="M22 30 H78" stroke="${SHADE}" stroke-width="3"/>
    <path d="M26 44 L74 70 M26 64 L74 90 M26 84 L74 110" stroke="${HI}" stroke-width="1.6" opacity=".7"/>
    <rect x="30" y="112" width="40" height="24" rx="4" fill="${SHADE}"/>
    <path d="M14 56 H86 M14 100 H86" stroke="${SHADE}" stroke-width="4"/>
    <rect x="44" y="52" width="12" height="8" rx="1.5" fill="${HI}"/><rect x="44" y="96" width="12" height="8" rx="1.5" fill="${HI}"/>
    <path d="M6 40 h8 v60 h-8 z M86 40 h8 v60 h-8 z"/>`],
  // external frame pack with a bedroll on top
  frame: (d) => [100, 100, `
    <path d="M14 10 V96 M86 10 V96 M14 10 H86 M14 94 H86" stroke="${C}" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M22 26 H78 V84 Q78 90 72 90 H28 Q22 90 22 84 Z"/>
    <rect x="18" y="4" width="64" height="16" rx="8"/>
    <path d="M32 4 v16 M68 4 v16" stroke="${d.color || SHADE}" stroke-width="3"/>
    <path d="M26 12 h48" stroke="${SHADE}" stroke-width="1.5"/>
    <rect x="30" y="50" width="40" height="32" rx="3" fill="${SHADE}"/>
    <path d="M30 58 H70" stroke="${HI}" stroke-width="2"/>
    <path d="M22 36 H78" stroke="${SHADE}" stroke-width="3"/>
    <rect x="4" y="44" width="10" height="30" rx="4"/><rect x="86" y="44" width="10" height="30" rx="4"/>`],
};
const RIG_LOOK = {
  // light chest harness: thin straps, one row of small pouches
  harness: () => [100, 50, `
    <path d="M22 1 L36 19 M78 1 L64 19" stroke="${C}" stroke-width="5" stroke-linecap="round"/>
    <path d="M3 17 h94 v6 h-94 z"/>
    ${Array.from({ length: 6 }, (_, i) => `<rect x="${4.5 + i * 15.3}" y="24" width="13" height="22" rx="2"/><path d="M${5.5 + i * 15.3} 30 h11" stroke="${SHADE}" stroke-width="2"/>`).join('')}`],
  // square 3×3 pouch panel
  panel: () => [100, 100, `
    <path d="M24 4 h12 l4 12 h20 l4 -12 h12 l2 16 H22 Z"/>
    <rect x="15" y="18" width="70" height="76" rx="5"/>
    ${Array.from({ length: 9 }, (_, k) => { const x = 19 + (k % 3) * 21.5, y = 22 + Math.floor(k / 3) * 23.6; return `<rect x="${x}" y="${y}" width="19" height="21" rx="2" fill="${SHADE}"/><path d="M${x + 2} ${y + 6} h15" stroke="${HI}" stroke-width="2"/>`; }).join('')}`],
};

function modIcon(d) {
  const w = d.w * 50, h = d.h * 50;
  let b;
  switch (d.slot) {
    case 'sight':
      b = d.scope
        ? `<rect x="${w * 0.1}" y="${h * 0.32}" width="${w * 0.8}" height="${h * 0.26}" rx="${h * 0.1}"/><rect x="${w * 0.04}" y="${h * 0.26}" width="${w * 0.14}" height="${h * 0.38}" rx="3"/><rect x="${w * 0.82}" y="${h * 0.24}" width="${w * 0.14}" height="${h * 0.42}" rx="3"/><rect x="${w * 0.35}" y="${h * 0.58}" width="${w * 0.08}" height="${h * 0.16}"/><rect x="${w * 0.58}" y="${h * 0.58}" width="${w * 0.08}" height="${h * 0.16}"/>`
        : d.model === 'prism' ? `<rect x="6" y="34" width="38" height="8" rx="2"/><rect x="9" y="14" width="30" height="20" rx="3"/><rect x="38" y="17" width="6" height="14" fill="#3d7fa6"/>`
        : `<rect x="8" y="34" width="34" height="8" rx="2"/><path d="M12 34 V18 Q12 12 18 12 H32 Q38 12 38 18 V34 Z" fill="none" stroke="${C}" stroke-width="5"/><circle cx="25" cy="24" r="2.5" fill="#ff3a2a"/>`;
      // variable-magnification optic: knurled power ring + throw lever (amber tick) near the eyepiece
      if (d.scope && d.zoomRange) b += `<rect x="${w * 0.66}" y="${h * 0.27}" width="${w * 0.1}" height="${h * 0.36}" rx="2"/><path d="M${w * 0.685} ${h * 0.29} v${h * 0.32} M${w * 0.71} ${h * 0.29} v${h * 0.32} M${w * 0.735} ${h * 0.29} v${h * 0.32}" stroke="${SHADE}" stroke-width="1.5"/><rect x="${w * 0.695}" y="${h * 0.12}" width="${w * 0.03}" height="${h * 0.16}" rx="1" fill="#d9a441"/>`;
      // thermal: germanium objective (amber-orange) + sensor housing
      if (d.scope && d.thermal) b += `<rect x="${w * 0.05}" y="${h * 0.3}" width="${w * 0.06}" height="${h * 0.3}" rx="2" fill="#e0702a"/><rect x="${w * 0.3}" y="${h * 0.12}" width="${w * 0.22}" height="${h * 0.2}" rx="3"/>`;
      break;
    case 'muzzle':
      b = d.suppressed
        ? `<rect x="${w * 0.06}" y="${h * 0.3}" width="${w * 0.84}" height="${h * 0.4}" rx="${h * 0.12}"/><path d="M${w * 0.2} ${h * 0.3} v${h * 0.4} M${w * 0.4} ${h * 0.3} v${h * 0.4} M${w * 0.6} ${h * 0.3} v${h * 0.4}" stroke="${SHADE}" stroke-width="2"/>`
        : d.model === 'comp' ? `<rect x="6" y="15" width="38" height="20" rx="2"/><path d="M14 15 v8 M22 15 v8 M30 15 v8" stroke="${SHADE}" stroke-width="3.5"/>`
        : d.model === 'hider' ? `<path d="M8 19 h30 l6 -3 v18 l-6 -3 h-30 z"/><path d="M28 19 v12 M34 18 v14" stroke="${SHADE}" stroke-width="2"/>`
        : `<rect x="10" y="17" width="30" height="16" rx="3"/><path d="M18 17 v16 M25 17 v16 M32 17 v16" stroke="${SHADE}" stroke-width="3"/>`;
      break;
    case 'barrel': {   // weapon-specific barrel: tube + gas block / front sight; fluted lines on match barrels
      const y = h * 0.42, th = Math.max(7, h * 0.16);
      b = `<rect x="4" y="${y}" width="${w - 10}" height="${th}" rx="2"/><rect x="${w - 9}" y="${y - 2}" width="6" height="${th + 4}" rx="1.5"/>`
        + `<rect x="${w * 0.55}" y="${y - 6}" width="10" height="${th + 9}" rx="1.5"/><rect x="3" y="${y - 3}" width="10" height="${th + 6}" rx="1.5"/>`
        + (d.model === 'barrel_match' ? `<path d="M18 ${y + th / 2} H${w * 0.52} M${w * 0.6} ${y + th / 2} H${w - 12}" stroke="${SHADE}" stroke-width="2" stroke-dasharray="7 3"/>` : '')
        + (d.model === 'barrel_long' ? `<rect x="${w * 0.25}" y="${y - 1.5}" width="${w * 0.22}" height="${th + 3}" rx="1.5" fill="${SHADE}"/>` : '');
      break;
    }
    case 'pgrip':   // rear / pistol grip
      b = d.model === 'pg_cqb' ? `<path d="M10 8 H38 L36 16 L30 44 H19 L22 16 Z"/>`
        : d.model === 'pg_thumb' ? `<path d="M12 8 H38 L36 16 L31 44 H17 L19 16 Z"/><rect x="34" y="12" width="12" height="5" rx="1.5"/>`
        : d.model === 'pg_heavy' ? `<path d="M9 8 H40 L37 17 L32 45 H15 L18 17 Z"/><rect x="18" y="30" width="13" height="8" fill="${SHADE}"/>`
        : `<path d="M12 8 H38 L36 16 L31 44 H18 L20 16 Z"/>`;
      if (d.model === 'pg_rubber') b += `<path d="M22 22 h10 M21 28 h10 M20 34 h10" stroke="${SHADE}" stroke-width="2.5"/>`;
      if (d.model === 'pg_ergo') b += `<path d="M20 20 q8 3 0 8 q8 3 0 8" stroke="${SHADE}" stroke-width="2" fill="none"/>`;
      break;
    case 'grip':
      if (d.variant === 'bipod') { b = `<rect x="8" y="10" width="34" height="9" rx="2"/><rect x="19" y="19" width="12" height="24" rx="3"/><path d="M22 43 L12 ${h - 4} M28 43 L38 ${h - 4}" stroke="${C}" stroke-width="3.5"/>`; break; }
      if (d.variant === 'heavy') { b = `<rect x="6" y="9" width="38" height="10" rx="2"/><rect x="15" y="19" width="20" height="26" rx="4"/><path d="M18 26 h14 M18 32 h14" stroke="${SHADE}" stroke-width="2"/>`; break; }
      if (d.variant === 'half') { b = `<rect x="8" y="12" width="34" height="9" rx="2"/><path d="M16 21 L32 21 L30 40 L20 40 Z"/>`; break; }
      b = d.model === 'agrip' ? `<rect x="8" y="12" width="34" height="9" rx="2"/><path d="M14 21 L36 21 L30 40 L22 40 Z"/>`
        : d.model === 'stubby' ? `<rect x="8" y="12" width="34" height="9" rx="2"/><rect x="18" y="21" width="14" height="14" rx="4"/>`
        : d.model === 'hstop' ? `<rect x="8" y="14" width="34" height="9" rx="2"/><path d="M28 23 L40 23 L34 33 L26 30 Z"/>`
        : `<rect x="8" y="10" width="34" height="9" rx="2"/><rect x="18" y="19" width="14" height="26" rx="4"/>`;
      break;
    case 'mag':
      b = d.model === 'drum'
        ? `<rect x="${w * 0.42}" y="6" width="${w * 0.16}" height="${h * 0.3}"/><circle cx="${w / 2}" cy="${h * 0.6}" r="${Math.min(w, h) * 0.32}"/><circle cx="${w / 2}" cy="${h * 0.6}" r="${Math.min(w, h) * 0.12}" fill="${SHADE}"/>`
        : d.model === 'tube' ? `<rect x="6" y="${h * 0.38}" width="${w - 12}" height="${h * 0.24}" rx="${h * 0.1}"/>`
        : `<path d="M${w * 0.32} 6 H${w * 0.68} L${w * 0.72} ${h - 6} H${w * 0.36} Z"/><path d="M${w * 0.36} ${h * 0.3} H${w * 0.66}" stroke="${SHADE}" stroke-width="2"/>`;
      break;
    case 'stock':
      if (d.model === 'stk_fold') { b = `<rect x="${w * 0.2}" y="${h * 0.3}" width="${w * 0.5}" height="${h * 0.22}" rx="2"/><circle cx="${w * 0.7}" cy="${h * 0.41}" r="${h * 0.16}"/><circle cx="${w * 0.7}" cy="${h * 0.41}" r="${h * 0.06}" fill="${SHADE}"/><rect x="${w * 0.12}" y="${h * 0.24}" width="${w * 0.1}" height="${h * 0.5}" rx="2"/>`; break; }
      if (d.variant === 'skel') { b = `<path d="M94 14 L14 12 L12 44 L26 44 L58 30 L94 30" fill="none" stroke="${C}" stroke-width="5"/><path d="M60 14 L30 40" stroke="${C}" stroke-width="4"/><rect x="6" y="10" width="8" height="36" rx="2"/>`; break; }
      if (d.variant === 'mono') { b = `<path d="M144 10 L10 8 L10 30 L60 30 L90 22 L144 22 Z"/><rect x="4" y="6" width="9" height="28" rx="2"/><path d="M40 30 V46 M34 46 H46" stroke="${C}" stroke-width="4"/>`; break; }
      if (d.variant === 'pad') { b = `<path d="M94 12 L14 12 L14 44 L28 44 L54 32 L94 32 Z"/><rect x="4" y="9" width="11" height="38" rx="4" fill="#5a3a2a"/>`; break; }
      if (d.variant === 'cqb') { b = `<rect x="44" y="17" width="50" height="10"/><path d="M50 12 L24 12 L24 40 L34 40 L50 28 Z"/><rect x="18" y="10" width="7" height="32" rx="2"/>`; break; }
      if (d.variant === 'cheek') { b = `<rect x="50" y="19" width="44" height="10"/><path d="M60 14 L14 14 L14 44 L26 44 L60 32 Z" fill="#8a7a58"/><rect x="18" y="6" width="34" height="7" rx="2"/><rect x="6" y="12" width="9" height="34" rx="2"/>`; break; }
      b = d.model === 'stk_pistol'
        ? `<path d="M88 14 L20 12 M88 34 L20 30" stroke="${C}" stroke-width="5" fill="none"/><rect x="8" y="6" width="14" height="38" rx="3"/>`
        : d.model === 'stk_adj'
        ? `<rect x="50" y="17" width="44" height="10"/><path d="M60 12 L14 12 L14 42 L26 42 L60 30 Z" fill="#8a7a58"/><rect x="6" y="10" width="9" height="34" rx="2"/>`
        : d.model === 'stk_heavy'
        ? `<path d="M94 10 L8 8 L8 46 L28 46 L58 34 L94 34 Z"/><rect x="26" y="2" width="44" height="8"/><path d="M16 18 L84 18" stroke="${SHADE}" stroke-width="4"/>`
        : `<path d="M94 12 L10 12 L10 44 L26 44 L54 32 L94 32 Z"/><path d="M20 22 L84 22" stroke="${SHADE}" stroke-width="4"/>`;
      break;
    case 'tactical':
      b = d.model === 'light'
        ? `<rect x="6" y="16" width="30" height="18" rx="5"/><rect x="34" y="13" width="9" height="24" rx="3"/><rect x="42" y="16" width="3" height="18" fill="#efe6c0"/>`
        : d.model === 'laser'
        ? `<rect x="8" y="15" width="32" height="20" rx="2"/><circle cx="40" cy="25" r="3" fill="#ff3a2a"/><path d="M14 15 v-4 h20 v4" fill="none" stroke="${C}" stroke-width="3"/>`
        : `<rect x="5" y="13" width="38" height="24" rx="2"/><rect x="41" y="16" width="3" height="10" fill="#efe6c0"/><circle cx="42" cy="31" r="2.6" fill="#ff3a2a"/><path d="M12 13 v-4 h24 v4" fill="none" stroke="${C}" stroke-width="3"/>`;
      break;
    default: b = '<rect x="10" y="12" width="30" height="26" rx="2"/>';
  }
  return svg(w, h, b);
}

// ---------------- meds ----------------
const MED = {
  m_band: () => svg(50, 50, `
    <path d="M28 30 L46 40 L42 47 L24 37 Z" fill="#e8e2d0" opacity="0.8"/>
    <circle cx="21" cy="24" r="15" fill="#ece6d4"/>
    <circle cx="21" cy="24" r="10" fill="none" stroke="rgba(0,0,0,0.18)" stroke-width="1.5"/>
    <circle cx="21" cy="24" r="5" fill="rgba(0,0,0,0.45)"/>`),
  m_kit: () => svg(100, 50, `
    <rect x="8" y="8" width="84" height="36" rx="4" fill="#9e2f2f"/>
    <rect x="8" y="8" width="84" height="8" rx="3" fill="rgba(0,0,0,0.25)"/>
    <rect x="44" y="16" width="12" height="24" fill="#f2ede0"/><rect x="38" y="22" width="24" height="12" fill="#f2ede0"/>
    <path d="M16 14 v26 M84 14 v26" stroke="rgba(0,0,0,0.3)" stroke-width="2"/>`),
  m_kit2: () => svg(100, 50, `
    <path d="M40 7 v-3 h20 v3" fill="none" stroke="${C}" stroke-width="3"/>
    <rect x="5" y="7" width="90" height="39" rx="5" fill="#8e2a2a"/>
    <rect x="5" y="7" width="90" height="8" rx="4" fill="rgba(0,0,0,0.25)"/>
    <rect x="44" y="16" width="12" height="26" fill="#f2ede0"/><rect x="37" y="23" width="26" height="12" fill="#f2ede0"/>
    <path d="M13 14 v29 M87 14 v29 M24 14 v29 M76 14 v29" stroke="rgba(0,0,0,0.28)" stroke-width="2"/>
    <rect x="64" y="38" width="10" height="4" rx="1.5" fill="rgba(255,255,255,0.3)"/>`),
  m_surg: () => svg(100, 50, `
    <path d="M38 8 v-3 h24 v3" fill="none" stroke="${C}" stroke-width="3"/>
    <rect x="6" y="8" width="88" height="36" rx="3" fill="#2d5f8a"/>
    <path d="M6 24 h88" stroke="rgba(0,0,0,0.35)" stroke-width="2"/>
    <rect x="45" y="13" width="10" height="26" fill="#e6eef4"/><rect x="37" y="21" width="26" height="10" fill="#e6eef4"/>
    <rect x="12" y="14" width="6" height="6" fill="rgba(255,255,255,0.4)"/>`),
  m_surg2: () => svg(100, 50, `
    <path d="M38 8 v-3 h24 v3" fill="none" stroke="${C}" stroke-width="3"/>
    <rect x="6" y="8" width="88" height="36" rx="3" fill="#d8dde2"/>
    <path d="M6 24 h88" stroke="rgba(0,0,0,0.25)" stroke-width="2"/>
    <rect x="45" y="13" width="10" height="26" fill="#c0392b"/><rect x="37" y="21" width="26" height="10" fill="#c0392b"/>
    <path d="M14 14 h12 M14 38 h12 M74 14 h12 M74 38 h12" stroke="#d9a441" stroke-width="2.5"/>`),
  m_pain: () => svg(50, 50, `
    <rect x="12" y="10" width="20" height="6" rx="1" fill="#e8e2cc"/>
    <rect x="10" y="16" width="24" height="28" rx="3" fill="#c9a636"/>
    <rect x="13" y="24" width="18" height="12" fill="#f3eedc"/>
    <path d="M16 30 h12" stroke="#b0392e" stroke-width="2.5"/>
    <ellipse cx="41" cy="40" rx="6" ry="3.4" fill="#f3eedc" transform="rotate(-30 41 40)"/>`),
  // stimulants / debuff clearing drugs (src/med-fx.js)
  m_stim: () => injectorIcon({ body: '#cfd3cc', cap: '#2f7a4a', band: '#3fae6a', liquid: '#7fe0a0' }),
  m_stim2: () => injectorIcon({ body: '#2b2e31', cap: '#e0662a', band: '#e0662a', liquid: '#ffb070', bands: 2, hazard: true }),
  m_clear2: () => injectorIcon({ body: '#e8e4ee', cap: '#6b45a8', band: '#9a6ad8', liquid: '#c9a8ff', cross: true }),
  m_light: () => injectorIcon({ body: '#e4eeec', cap: '#2f7f78', band: '#5fb0a8', liquid: '#a8f0e6' }),
  m_gel: () => svg(50, 50, `
    <rect x="20" y="4" width="10" height="6" rx="1.5" fill="#3a3d40"/>
    <rect x="21.5" y="9" width="7" height="7" fill="#6a6d70"/>
    <path d="M13 16 H37 L42 45 H8 Z" fill="#e0a040"/>
    <path d="M13 16 H37 L38 21 H12 Z" fill="rgba(0,0,0,0.22)"/>
    <rect x="11" y="26" width="28" height="11" fill="#f4ecd8"/>
    <path d="M14 33 q3 -5 6 0 t6 0 t6 0 t4 -1" fill="none" stroke="#c0602a" stroke-width="2"/>
    <path d="M9 43 H41" stroke="rgba(0,0,0,0.25)" stroke-width="2"/>`),
  m_clear: () => svg(50, 50, `
    <path d="M22 4 h6 l2 9 h-10 Z" fill="#2f86a8"/>
    <rect x="17" y="13" width="16" height="5" rx="1" fill="#e6eef2"/>
    <rect x="15" y="18" width="20" height="28" rx="5" fill="#eaf4f8"/>
    <rect x="15" y="25" width="20" height="11" fill="#4ab0d0"/>
    <path d="M20 30.5 h10 M25 26.5 v8" stroke="#eaf4f8" stroke-width="2.2"/>
    <rect x="17" y="40" width="16" height="3" rx="1" fill="rgba(0,0,0,0.12)"/>
    <path d="M35 9 l6 -3 M35 12 l7 0 M35 15 l6 3" stroke="#8fd0e8" stroke-width="1.6" stroke-linecap="round"/>`),
};

// ---- 紫・金の上位版: 既存の描画を色替え（#hex の置換）して流用 ----
const tint = (fn, map) => () => Object.entries(map).reduce((h, [a, b]) => h.split(a).join(b), fn());
const PUR = '#a873e0', GLD = '#e8c03a';
Object.assign(MED, {
  m_band2: tint(() => MED.m_band(), { '#ece6d4': '#d9c4f2', '#e8e2d0': '#b58ae6', 'rgba(0,0,0,0.45)': PUR }),
  m_band3: tint(() => MED.m_band(), { '#ece6d4': '#f7e7a3', '#e8e2d0': GLD, 'rgba(0,0,0,0.45)': '#b88a10' }),
  m_kit3: tint(() => MED.m_kit2(), { '#8e2a2a': '#b8921c', '#f2ede0': '#fff6d0' }),
  m_surg3: tint(() => MED.m_surg(), { '#2d5f8a': '#6a3fa8', '#e6eef4': '#efe4fb' }),
  m_pain2: tint(() => MED.m_pain(), { '#c9a636': '#8a58c8', '#b0392e': '#4a2a80' }),
  m_pain3: tint(() => MED.m_pain(), { '#c9a636': '#e8b422', '#f3eedc': '#fff8d8', '#b0392e': '#8a5a00' }),
  m_stim3: () => injectorIcon({ body: '#e4dcef', cap: '#6b45a8', band: PUR, liquid: '#d0b0ff', bands: 2 }),
  m_clear3: tint(() => MED.m_clear(), { '#2f86a8': '#6b45a8', '#4ab0d0': PUR, '#8fd0e8': '#c9a8ff' }),
});

/** Auto-injector pen, drawn diagonally: body + coloured cap / bands + drug window. */
function injectorIcon(o) {
  const bands = Array.from({ length: o.bands || 1 }, (_, i) => `<rect x="${15 + i * 5}" y="19" width="3" height="12" fill="${o.band}"/>`).join('');
  return svg(50, 50, `<g transform="rotate(-40 25 25)">
    <rect x="2" y="21.5" width="6" height="7" rx="1" fill="#8d9296"/>
    <rect x="6" y="19" width="34" height="12" rx="5" fill="${o.body}"/>
    <rect x="6" y="19" width="34" height="4" rx="2" fill="rgba(255,255,255,0.18)"/>
    ${bands}
    <rect x="${o.bands > 1 ? 26 : 22}" y="22" width="9" height="6" rx="1" fill="${o.liquid}" stroke="rgba(0,0,0,0.35)" stroke-width="0.8"/>
    ${o.cross ? '<path d="M14 25 h6 M17 22 v6" stroke="#9a6ad8" stroke-width="1.8"/>' : ''}
    ${o.hazard ? '<path d="M36 19 l-3 12 M39 19 l-3 12" stroke="#e0662a" stroke-width="1.2" opacity="0.8"/>' : ''}
    <rect x="38" y="17.5" width="9" height="15" rx="2.5" fill="${o.cap}"/>
    <rect x="44" y="20" width="2" height="10" fill="rgba(0,0,0,0.25)"/>
  </g>`);
}

// ---------------- loot ----------------
const LOOT = {
  l_bolts: () => svg(50, 50, `
    <path d="M17 8 L29 8 L35 18 L29 28 L17 28 L11 18 Z"/><circle cx="23" cy="18" r="4.5" fill="${SHADE}"/>
    <rect x="27" y="30" width="16" height="7" rx="1"/><path d="M34 33.5 h12" stroke="${C}" stroke-width="4"/>
    <path d="M37 31 v6 M40 31 v6 M43 31 v6" stroke="${SHADE}" stroke-width="1"/>`),
  l_wire: () => svg(50, 50, `
    <circle cx="25" cy="25" r="16" fill="none" stroke="#c07a42" stroke-width="7"/>
    <circle cx="25" cy="25" r="16" fill="none" stroke="rgba(0,0,0,0.25)" stroke-width="7" stroke-dasharray="1.5 2.5"/>
    <circle cx="25" cy="25" r="7" fill="rgba(0,0,0,0.5)"/><path d="M40 30 Q46 40 40 46" fill="none" stroke="#c07a42" stroke-width="2"/>`),
  l_fuse: () => svg(50, 50, `
    <rect x="6" y="19" width="8" height="12" rx="1.5"/><rect x="36" y="19" width="8" height="12" rx="1.5"/>
    <rect x="14" y="17" width="22" height="16" rx="2" fill="#d8d3b8" opacity="0.85"/>
    <path d="M14 25 Q20 20 25 25 T36 25" fill="none" stroke="#7a4b2a" stroke-width="1.5"/>`),
  l_tape: () => svg(50, 50, `
    <circle cx="24" cy="25" r="16" fill="none" stroke="${C}" stroke-width="9"/>
    <circle cx="24" cy="25" r="7.5" fill="none" stroke="#a08a5a" stroke-width="3"/>
    <path d="M38 33 L46 44 L40 46 L34 37 Z"/>`),
  l_circuit: () => svg(50, 50, `
    <rect x="6" y="8" width="38" height="34" rx="2" fill="#2f6b33"/>
    <rect x="16" y="16" width="16" height="16" fill="#1c1e1c"/>
    <path d="M18 14 v-2 M22 14 v-2 M26 14 v-2 M30 14 v-2 M18 34 v2 M22 34 v2 M26 34 v2 M30 34 v2" stroke="#c9c3a0" stroke-width="1.5"/>
    <path d="M8 20 h6 M8 28 h6 M34 22 h8 M34 30 h4 v6 h4" stroke="#c9b46a" stroke-width="1.3" fill="none"/>
    <circle cx="38" cy="14" r="2" fill="#c9b46a"/>`),
  l_lens: () => svg(50, 50, `
    <circle cx="25" cy="25" r="17"/><circle cx="25" cy="25" r="12" fill="#3f6f8a"/>
    <circle cx="25" cy="25" r="6" fill="#16242e"/><path d="M17 19 Q21 14 27 14" stroke="rgba(255,255,255,0.7)" stroke-width="2" fill="none"/>`),
  l_chain: () => svg(50, 50, `
    <path d="M10 10 Q8 34 25 40 Q42 34 40 10" fill="none" stroke="#d9b440" stroke-width="3" stroke-dasharray="4 1.5"/>
    <circle cx="25" cy="40" r="5.5" fill="#d9b440"/><circle cx="25" cy="40" r="2.5" fill="rgba(0,0,0,0.3)"/>`),
  l_hdd: () => svg(50, 50, `
    <rect x="8" y="6" width="34" height="38" rx="2"/>
    <circle cx="25" cy="22" r="11" fill="${SHADE}"/><circle cx="25" cy="22" r="2.5"/>
    <path d="M26 23 L35 32" stroke="${C}" stroke-width="2.5"/>
    <rect x="12" y="37" width="26" height="4" fill="#b03a3a"/>`),
  l_diamond: () => svg(50, 50, `
    <g class="gz-dia-mark"></g><path d="M14 12 h22 l9 11 -20 22 -20 -22 z" fill="#e8323c"/>
    <path d="M5 23 h40 M14 12 l6 11 5 -11 5 11 6 -11 M20 23 l5 22 5 -22" fill="none" stroke="#7a1018" stroke-width="1.3" opacity="0.75"/>
    <path d="M14 12 l6 11 -15 0 z" fill="#ff8a8f" opacity="0.55"/><path d="M25 12 l5 11 h-10 z" fill="#ffd0d3" opacity="0.5"/>
    <path d="M9 9 l2 -4 2 4 -2 4z M40 6 l1.5 -3 1.5 3 -1.5 3z" fill="#fff" opacity="0.85"/>`),
  l_watch: () => svg(50, 50, `
    <circle cx="25" cy="8" r="4" fill="none" stroke="#e0c050" stroke-width="2.2"/>
    <circle cx="25" cy="28" r="15" fill="#e0c050"/><circle cx="25" cy="28" r="12" fill="#efe8d0"/>
    <path d="M25 28 V19 M25 28 L31 31" stroke="#222" stroke-width="1.8"/>
    <circle cx="25" cy="28" r="1.5" fill="#222"/>`),
  l_docs: () => svg(50, 50, `
    <path d="M6 12 h14 l4 4 h20 v26 h-38 z" fill="#c0a070"/>
    <rect x="9" y="20" width="32" height="20" fill="#e8dcc0"/>
    <rect x="12" y="25" width="26" height="6" fill="#a83232"/>
    <path d="M12 35 h18 M12 38 h12" stroke="#777" stroke-width="1"/>`),
  l_cig: () => svg(50, 100, `
    <rect x="10" y="10" width="30" height="80" rx="2" fill="#e8e2d6"/>
    <rect x="10" y="10" width="30" height="26" fill="#c04a3a"/>
    <rect x="10" y="64" width="30" height="8" fill="#c04a3a"/>
    <path d="M14 46 h22 M14 50 h16" stroke="#555" stroke-width="1.5"/>`),
  l_whiskey: () => svg(50, 100, `
    <rect x="20" y="6" width="10" height="10" fill="#2a2a2a"/>
    <path d="M21 16 h8 v14 q11 6 11 18 v40 q0 4 -4 4 h-22 q-4 0 -4 -4 v-40 q0 -12 11 -18 z" fill="#a0602a"/>
    <rect x="12" y="52" width="26" height="22" fill="#efe6cc"/>
    <path d="M16 60 h18 M16 66 h12" stroke="#7a3a1a" stroke-width="1.6"/>
    <path d="M14 48 v36" stroke="rgba(255,255,255,0.25)" stroke-width="2"/>`),
  l_tools: () => svg(100, 50, `
    <path d="M8 19 q2 -10 12 -9 l-4 6 3 4 7 -2 q2 8 -6 11 l40 0 v6 l-42 0 q-10 -2 -10 -16 z"/>
    <rect x="58" y="14" width="22" height="9" rx="3" fill="#b03030"/>
    <path d="M80 18.5 h14" stroke="${C}" stroke-width="3"/>
    <rect x="58" y="30" width="34" height="6" rx="1"/>`),
  l_gpu: () => svg(100, 50, `
    <rect x="4" y="8" width="90" height="30" rx="2"/>
    <circle cx="30" cy="23" r="11" fill="${SHADE}"/><circle cx="66" cy="23" r="11" fill="${SHADE}"/>
    <path d="M30 13 v20 M20 23 h20 M66 13 v20 M56 23 h20" stroke="${C}" stroke-width="1.6" opacity="0.7"/>
    <path d="M14 38 v6 h40 v-6" fill="#c9b46a"/>
    <path d="M14 40 h40" stroke="#c9b46a" stroke-width="4" stroke-dasharray="2 1.2"/>`),
  l_scanner: () => svg(100, 50, `
    <rect x="6" y="8" width="70" height="34" rx="6" fill="#e0e6ea"/>
    <rect x="12" y="13" width="34" height="24" rx="2" fill="#1d3a4a"/>
    <path d="M14 27 l6 0 3 -8 4 14 3 -6 h12" stroke="#5fe0a0" stroke-width="1.6" fill="none"/>
    <circle cx="58" cy="20" r="4" fill="#3a7ab0"/><circle cx="58" cy="31" r="3" fill="#b03a3a"/>
    <path d="M76 18 h14 q4 0 4 4 v6 q0 4 -4 4 h-14 z" fill="#b8c2c8"/>`),
  l_battery: () => svg(100, 100, `
    <rect x="14" y="14" width="14" height="10"/><rect x="72" y="14" width="14" height="10"/>
    <rect x="8" y="24" width="84" height="62" rx="3"/>
    <rect x="8" y="24" width="84" height="12" fill="${SHADE}"/>
    <path d="M18 54 h10 M23 49 v10 M72 54 h10" stroke="#d9a441" stroke-width="3"/>
    <rect x="34" y="46" width="32" height="20" fill="#d9a441" opacity="0.65"/>`),
  l_fuel: () => svg(100, 100, `
    <path d="M22 10 h30 l6 6 h22 v70 q0 6 -6 6 h-52 q-6 0 -6 -6 v-70 z" fill="#a02a2a"/>
    <path d="M30 10 h18 v8 h-18 z" fill="${SHADE}"/>
    <rect x="64" y="6" width="12" height="12" rx="2" fill="#555"/>
    <path d="M24 34 L72 80 M72 34 L24 80" stroke="rgba(0,0,0,0.35)" stroke-width="5"/>
    <path d="M22 28 h56" stroke="rgba(255,255,255,0.15)" stroke-width="2"/>`),
  l_radio: () => svg(100, 100, `
    <path d="M70 34 L82 4" stroke="${C}" stroke-width="3"/>
    <rect x="10" y="30" width="80" height="58" rx="4"/>
    <rect x="18" y="40" width="34" height="16" fill="#2a3424"/>
    <path d="M22 48 h26" stroke="#9fd06a" stroke-width="2" stroke-dasharray="3 2"/>
    <circle cx="70" cy="48" r="9" fill="${SHADE}"/><circle cx="70" cy="48" r="3"/>
    <path d="M18 66 h64 M18 72 h64 M18 78 h64" stroke="${SHADE}" stroke-width="3"/>`),
  // ---- 鍵の部屋の品（第5ガレージ・工具庫・艇庫）
  l_turbo: () => svg(100, 100, `
    <circle cx="44" cy="56" r="34" fill="#8f969c"/><circle cx="44" cy="56" r="20" fill="#3a3f45"/>
    <path d="M44 40 q10 8 0 16 q-10 8 0 16 M28 56 q8 -10 16 0 q8 10 16 0" fill="none" stroke="#c8ced4" stroke-width="3"/><circle cx="44" cy="56" r="5" fill="#d8dee4"/>
    <rect x="56" y="14" width="30" height="22" rx="4" fill="#6a7076"/><path d="M82 14 v22" stroke="#c84a2a" stroke-width="5"/>`),
  l_ecu: () => svg(100, 50, `
    <rect x="10" y="8" width="68" height="34" rx="4" fill="#30343a"/>
    <path d="M18 14 h44 M18 20 h44 M18 26 h44" stroke="#5a6068" stroke-width="2.4"/><rect x="18" y="31" width="20" height="6" fill="#c8a83a"/>
    <rect x="78" y="14" width="12" height="22" fill="#9a9ea2"/><path d="M90 18 h6 M90 25 h6 M90 32 h6" stroke="#d8c060" stroke-width="2"/>`),
  l_carbatt: () => svg(100, 100, `
    <rect x="12" y="28" width="76" height="58" rx="5" fill="#1f4a7a"/><rect x="12" y="28" width="76" height="12" fill="#163656"/>
    <rect x="22" y="16" width="14" height="12" fill="#c84a2a"/><rect x="64" y="16" width="14" height="12" fill="#333"/>
    <path d="M52 46 L38 66 h12 l-4 16 l18 -24 h-12 z" fill="#ffd040"/>`),
  l_catalyst: () => svg(100, 50, `
    <rect x="4" y="20" width="18" height="10" fill="#8a847a"/><rect x="78" y="20" width="18" height="10" fill="#8a847a"/>
    <path d="M22 16 q8 -8 16 -8 h24 q8 0 16 8 v18 q-8 8 -16 8 h-24 q-8 0 -16 -8 z" fill="#a8a296"/>
    <path d="M34 12 v26 M42 10 v30 M50 10 v30 M58 10 v30 M66 12 v26" stroke="${SHADE}" stroke-width="2"/>`),
  l_caliper: () => svg(100, 50, `
    <rect x="6" y="6" width="88" height="38" rx="4" fill="#7a2a2a"/><rect x="12" y="11" width="76" height="28" fill="#2a1a1a"/>
    <path d="M18 20 h62" stroke="#d8dee4" stroke-width="4"/><path d="M24 20 v14 M38 20 v10" stroke="#d8dee4" stroke-width="4"/>
    <path d="M46 20 v-5 M52 20 v-3 M58 20 v-5 M64 20 v-3 M70 20 v-5" stroke="#889" stroke-width="1.2"/><circle cx="70" cy="31" r="6" fill="none" stroke="#c8ced4" stroke-width="2.4"/>`),
  l_plc: () => svg(50, 50, `
    <rect x="7" y="7" width="36" height="36" rx="2" fill="#1e6a52"/><rect x="16" y="16" width="18" height="18" fill="#222"/>
    <path d="M7 14 h9 M7 22 h9 M7 30 h9 M34 20 h9 M34 28 h9 M20 7 v9 M30 34 v9" stroke="#d8c060" stroke-width="1.8"/><circle cx="37" cy="13" r="2.4" fill="#e04a3a"/>`),
  l_servo: () => svg(100, 50, `
    <rect x="14" y="8" width="52" height="34" rx="3" fill="#3a3e44"/><rect x="22" y="8" width="8" height="34" fill="#c8742a"/><rect x="50" y="8" width="8" height="34" fill="#c8742a"/>
    <rect x="66" y="14" width="10" height="22" fill="#9a9ea2"/><rect x="76" y="21" width="18" height="8" fill="#c8ced4"/><path d="M14 16 q-10 0 -8 12" fill="none" stroke="#c84a2a" stroke-width="2.4"/>`),
  l_carbide: () => svg(50, 50, `
    <rect x="8" y="30" width="34" height="12" rx="2" fill="#5a3a24"/>
    <path d="M13 30 v-18 l4 -6 l4 6 v18 z M23 30 v-22 l4 -5 l4 5 v22 z M33 30 v-16 l4 -6 l4 6 v16 z" fill="#c0a848"/>
    <path d="M15 14 l4 10 M25 12 l4 12 M35 16 l4 8" stroke="${SHADE}" stroke-width="1.4"/>`),
  l_gyro: () => svg(100, 100, `
    <rect x="22" y="76" width="56" height="16" rx="3" fill="#6a4a2a"/>
    <circle cx="50" cy="46" r="34" fill="none" stroke="#b08a40" stroke-width="7"/><ellipse cx="50" cy="46" rx="34" ry="13" fill="none" stroke="#d8b860" stroke-width="3"/>
    <circle cx="50" cy="46" r="18" fill="#efe8d2"/><path d="M50 30 l5 16 h-10 z" fill="#b03a2a"/><path d="M50 62 l5 -16 h-10 z" fill="#333"/><circle cx="50" cy="46" r="3" fill="#b08a40"/>`),
  l_sonar: () => svg(100, 50, `
    <rect x="10" y="5" width="80" height="40" rx="4" fill="#2a3a44"/><rect x="16" y="10" width="54" height="30" fill="#0e2a30"/>
    <path d="M18 34 q12 -8 22 -2 t28 -6" fill="none" stroke="#5ae0b0" stroke-width="2.4"/><path d="M30 20 q5 -4 9 0 l4 -3 v6 l-4 -3 q-4 4 -9 0 z" fill="#5ae0b0"/>
    <circle cx="80" cy="18" r="4" fill="#c8ced4"/><circle cx="80" cy="32" r="4" fill="#c8742a"/>`),
  l_chrono: () => svg(50, 50, `
    <rect x="5" y="10" width="40" height="34" rx="3" fill="#6a4a2a"/><circle cx="25" cy="27" r="14" fill="#d0b060"/><circle cx="25" cy="27" r="11" fill="#f4eedc"/>
    <path d="M25 27 v-8 M25 27 l6 3" stroke="#222" stroke-width="1.8"/><path d="M5 16 h40" stroke="#d0b060" stroke-width="1.6"/>`),
  l_vhf: () => svg(50, 100, `
    <rect x="30" y="4" width="6" height="26" rx="2" fill="#222"/><rect x="10" y="26" width="30" height="68" rx="5" fill="#d8702a"/>
    <rect x="15" y="34" width="20" height="18" fill="#1e2a2a"/><path d="M18 44 h14" stroke="#9fd06a" stroke-width="2"/>
    <path d="M16 62 h18 M16 68 h18 M16 74 h18" stroke="${SHADE}" stroke-width="3"/><circle cx="19" cy="85" r="3" fill="#222"/><circle cx="31" cy="85" r="3" fill="#222"/>`),
  // ---- valuables & materials added 2026-12
  l_matches: () => svg(50, 50, `
    <rect x="8" y="14" width="34" height="24" rx="2" fill="#c8402a"/>
    <rect x="8" y="14" width="34" height="5" fill="#7a2a1a"/>
    <path d="M14 26 h22" stroke="#f0e0b0" stroke-width="3"/>
    <path d="M30 8 L40 18" stroke="#e8d0a0" stroke-width="2.4"/><circle cx="29" cy="7" r="2.6" fill="#a02a1a"/>`),
  l_candle: () => svg(50, 50, `
    <rect x="10" y="16" width="8" height="28" rx="1" fill="#efe8d2"/><rect x="21" y="12" width="8" height="32" rx="1" fill="#e8e0c8"/><rect x="32" y="18" width="8" height="26" rx="1" fill="#efe8d2"/>
    <path d="M14 16 v-4 M25 12 v-4 M36 18 v-4" stroke="#333" stroke-width="1.4"/>
    <path d="M8 34 h34" stroke="#8a6a3a" stroke-width="3"/>`),
  l_soap: () => svg(50, 50, `
    <rect x="8" y="16" width="34" height="20" rx="7" fill="#9ac8c0"/>
    <rect x="12" y="20" width="26" height="12" rx="5" fill="#b8e0d8"/>
    <circle cx="38" cy="12" r="3" fill="none" stroke="#cfeeea" stroke-width="1.3"/><circle cx="43" cy="18" r="2" fill="none" stroke="#cfeeea" stroke-width="1.2"/>`),
  l_pliers: () => svg(50, 50, `
    <path d="M22 26 L8 44 M28 26 L42 44" stroke="#b03a30" stroke-width="6" stroke-linecap="round"/>
    <path d="M22 26 L20 6 L25 4 L27 24 M28 26 L30 6 L25 4" fill="#8a8e92" stroke="#6a6e72" stroke-width="1.5"/>
    <circle cx="25" cy="25" r="3.2" fill="#555"/>`),
  l_plug: () => svg(50, 50, `
    <rect x="22" y="4" width="6" height="8" fill="#9a9a90"/>
    <rect x="18" y="12" width="14" height="16" rx="2" fill="#efece0"/>
    <path d="M18 16 h14 M18 20 h14 M18 24 h14" stroke="#c9c3b0" stroke-width="1.2"/>
    <path d="M17 28 h16 l-2 5 h-12 z" fill="#8a8e92"/><rect x="22" y="33" width="6" height="9" fill="#9a9ea2"/><path d="M25 42 v4" stroke="#555" stroke-width="2"/>`),
  l_cord: () => svg(100, 50, `
    <rect x="58" y="14" width="34" height="18" rx="3" fill="#e0e0d8"/>
    <rect x="64" y="20" width="6" height="6" rx="1" fill="#555"/><rect x="78" y="20" width="6" height="6" rx="1" fill="#555"/>
    <path d="M58 23 C40 23 46 40 28 38 C14 36 18 16 30 16 C40 16 38 30 24 32 C14 33 10 28 8 24" fill="none" stroke="#d8d8d0" stroke-width="4"/>
    <rect x="2" y="20" width="9" height="8" rx="1" fill="#bbb"/>`),
  l_drill: () => svg(100, 50, `
    <path d="M14 10 h44 q6 0 6 6 v8 q0 6 -6 6 h-44 z" fill="#d8a020"/>
    <path d="M64 15 h12 v10 h-12 z" fill="#555"/><path d="M76 20 h20" stroke="#9a9ea2" stroke-width="3"/>
    <path d="M24 30 l-4 14 h16 l2 -14 z" fill="#2a2a2a"/><rect x="16" y="40" width="24" height="7" rx="1" fill="#3a3a3a"/>`),
  l_coffee: () => svg(50, 50, `
    <rect x="14" y="6" width="22" height="7" rx="1" fill="#c8a050"/>
    <path d="M12 13 h26 v28 q0 4 -4 4 h-18 q-4 0 -4 -4 z" fill="#5a3a24"/>
    <rect x="12" y="22" width="26" height="12" fill="#e8d8b0"/><path d="M18 28 h14" stroke="#5a3a24" stroke-width="2"/>`),
  l_ram: () => svg(50, 50, `
    <rect x="4" y="14" width="42" height="18" rx="1" fill="#2f6a3a"/>
    <rect x="8" y="17" width="7" height="9" fill="#1a1a1a"/><rect x="17" y="17" width="7" height="9" fill="#1a1a1a"/><rect x="26" y="17" width="7" height="9" fill="#1a1a1a"/><rect x="35" y="17" width="7" height="9" fill="#1a1a1a"/>
    <path d="M6 32 v5 M10 32 v5 M14 32 v5 M18 32 v5 M22 32 v5 M28 32 v5 M32 32 v5 M36 32 v5 M40 32 v5 M44 32 v5" stroke="#d9b440" stroke-width="2"/>`),
  l_powerbank: () => svg(50, 50, `
    <rect x="13" y="6" width="24" height="38" rx="4" fill="#2a2e34"/>
    <rect x="17" y="12" width="16" height="4" rx="1" fill="#4af08a"/><rect x="17" y="18" width="16" height="4" rx="1" fill="#4af08a"/><rect x="17" y="24" width="16" height="4" rx="1" fill="#4af08a" opacity="0.4"/>
    <rect x="21" y="38" width="8" height="3" fill="#888"/>`),
  l_tea: () => svg(50, 50, `
    <rect x="13" y="6" width="24" height="6" rx="1" fill="#c9a23a"/>
    <rect x="12" y="12" width="26" height="32" rx="2" fill="#3a6a4a"/>
    <circle cx="25" cy="28" r="8" fill="#c9a23a"/><path d="M25 22 q-4 6 0 12 q4 -6 0 -12" fill="#3a6a4a"/>`),
  l_tube: () => svg(50, 50, `
    <path d="M17 36 v-18 q0 -12 8 -12 q8 0 8 12 v18 z" fill="#d8e0e4" opacity="0.75"/>
    <rect x="20" y="16" width="10" height="16" fill="#8a8e92"/><path d="M22 20 h6 M22 24 h6 M22 28 h6" stroke="#e08a3a" stroke-width="1.5"/>
    <rect x="15" y="36" width="20" height="6" fill="#2a2a2a"/><path d="M19 42 v4 M23 42 v4 M27 42 v4 M31 42 v4" stroke="#aaa" stroke-width="1.4"/>`),
  l_ssd: () => svg(50, 50, `
    <rect x="7" y="10" width="36" height="30" rx="2" fill="#30343a"/>
    <rect x="11" y="14" width="28" height="12" fill="#4a5260"/>
    <path d="M14 20 h12" stroke="#e0e6ea" stroke-width="2.5"/>
    <path d="M11 34 h28" stroke="#d9b440" stroke-width="3" stroke-dasharray="2 1.5"/>`),
  l_lighter: () => svg(50, 50, `
    <rect x="13" y="16" width="24" height="28" rx="3" fill="#c8ccd0"/>
    <path d="M13 16 h24 v-6 q0 -3 -3 -3 h-18 q-3 0 -3 3 z" fill="#aab0b6"/>
    <path d="M17 24 q8 6 16 0 M17 32 q8 6 16 0" fill="none" stroke="#8a9096" stroke-width="1.3"/>
    <path d="M29 10 q-5 -4 0 -9 q5 5 0 9 z" fill="#e08a3a"/>`),
  l_sake: () => svg(50, 100, `
    <rect x="20" y="4" width="10" height="10" fill="#c83a3a"/>
    <path d="M20 14 h10 v14 q12 6 12 20 v40 q0 6 -6 6 h-22 q-6 0 -6 -6 v-40 q0 -14 12 -20 z" fill="#d8e6e0"/>
    <rect x="13" y="50" width="24" height="32" fill="#f4f0e4"/>
    <path d="M25 54 v24 M20 60 h10 M20 68 h10" stroke="#1a1a1a" stroke-width="2.4"/>`),
  l_ampoule: () => svg(50, 50, `
    <rect x="6" y="18" width="38" height="24" rx="2" fill="#e8f0f4"/>
    <rect x="6" y="18" width="38" height="6" fill="#3a7ab0"/>
    <path d="M14 10 v18 M22 10 v18 M30 10 v18 M38 10 v18" stroke="#d0e4ee" stroke-width="5" stroke-linecap="round"/>
    <path d="M14 30 h24" stroke="#3a7ab0" stroke-width="2"/>`),
  l_motor: () => svg(100, 50, `
    <rect x="16" y="10" width="48" height="30" rx="4" fill="#7a6a5a"/>
    <path d="M24 10 v30 M32 10 v30 M40 10 v30 M48 10 v30 M56 10 v30" stroke="${SHADE}" stroke-width="2"/>
    <rect x="64" y="16" width="10" height="18" fill="#9a9ea2"/><path d="M74 25 h20" stroke="#ccc" stroke-width="3"/>
    <path d="M16 18 h-8 M16 30 h-8" stroke="#c84a2a" stroke-width="2"/>`),
  l_map: () => svg(50, 50, `
    <path d="M5 10 l13 -4 l14 4 l13 -4 v34 l-13 4 l-14 -4 l-13 4 z" fill="#c8b888"/>
    <path d="M18 6 v34 M32 10 v34" stroke="${SHADE}" stroke-width="1"/>
    <path d="M9 30 q8 -14 18 -6 t14 -12" fill="none" stroke="#b03a3a" stroke-width="1.8" stroke-dasharray="3 2"/>
    <path d="M36 14 l4 4 m0 -4 l-4 4" stroke="#b03a3a" stroke-width="2"/>`),
  l_ring: () => svg(50, 50, `
    <ellipse cx="25" cy="30" rx="14" ry="12" fill="none" stroke="#e0b840" stroke-width="5"/>
    <path d="M19 15 l6 -8 l6 8 l-6 5 z" fill="#5ad0f0"/><path d="M19 15 h12" stroke="#2a90b0" stroke-width="1"/>`),
  l_laptop: () => svg(100, 100, `
    <rect x="14" y="14" width="72" height="46" rx="3" fill="#3a3e44"/>
    <rect x="19" y="19" width="62" height="36" fill="#1a2430"/>
    <rect x="38" y="30" width="24" height="16" rx="2" fill="none" stroke="#e05a4a" stroke-width="2.5"/><path d="M43 30 v-4 q7 -8 14 0 v4" fill="none" stroke="#e05a4a" stroke-width="2.5"/>
    <path d="M6 64 h88 l-6 18 h-76 z" fill="#555a62"/><path d="M16 70 h68 M18 75 h64" stroke="#3a3e44" stroke-width="2.5" stroke-dasharray="4 2"/>`),
  l_defib: () => svg(100, 100, `
    <rect x="10" y="16" width="80" height="70" rx="8" fill="#e8c020"/>
    <rect x="18" y="26" width="64" height="38" rx="4" fill="#f4f0e4"/>
    <path d="M50 34 c-6 -8 -18 -2 -12 8 l12 12 l12 -12 c6 -10 -6 -16 -12 -8 z" fill="#3aa04a"/>
    <path d="M50 38 l-4 8 h6 l-4 8" stroke="#fff" stroke-width="2" fill="none"/>
    <rect x="38" y="8" width="24" height="10" rx="3" fill="#2a2a2a"/><path d="M22 74 h56" stroke="#a08010" stroke-width="3"/>`),
  l_satphone: () => svg(50, 100, `
    <rect x="30" y="4" width="8" height="30" rx="3" fill="#2a2e2a"/>
    <rect x="10" y="22" width="30" height="72" rx="5" fill="#3a4a3a"/>
    <rect x="15" y="30" width="20" height="16" fill="#9fd06a" opacity="0.8"/>
    <path d="M17 54 h4 M23 54 h4 M29 54 h4 M17 62 h4 M23 62 h4 M29 62 h4 M17 70 h4 M23 70 h4 M29 70 h4 M17 78 h4 M23 78 h4 M29 78 h4" stroke="#1a1a1a" stroke-width="4"/>`),
  l_ledger: () => svg(50, 50, `
    <rect x="9" y="6" width="32" height="38" rx="2" fill="#5a2a20"/>
    <rect x="9" y="6" width="5" height="38" fill="#3a1a12"/>
    <rect x="18" y="14" width="18" height="8" fill="#d9b440"/>
    <path d="M38 30 h6 v6 h-6" fill="#8a1f1a"/>`),
  l_rolex: () => svg(50, 50, `
    <rect x="17" y="2" width="16" height="12" fill="#c8b060"/><rect x="17" y="36" width="16" height="12" fill="#c8b060"/>
    <circle cx="25" cy="25" r="14" fill="#d8c070"/><circle cx="25" cy="25" r="11" fill="#1a3a2a"/>
    <path d="M25 25 V17 M25 25 L30 28" stroke="#f0e8c0" stroke-width="1.6"/><circle cx="25" cy="16" r="1.2" fill="#f0e8c0"/>
    <rect x="38" y="23" width="3" height="4" fill="#c8b060"/>`),
  l_goldbar: () => svg(50, 50, `
    <path d="M10 18 h30 l6 18 h-42 z" fill="#f0c840"/>
    <path d="M10 18 h30 l-3 6 h-24 z" fill="#ffe08a"/>
    <path d="M15 30 h20" stroke="#b08a20" stroke-width="1.6"/><path d="M18 33 h14" stroke="#b08a20" stroke-width="1"/>
    <path d="M40 10 l1.5 -3 1.5 3 -1.5 3z" fill="#fff" opacity="0.9"/>`),
  l_chip: () => svg(50, 50, `
    <rect x="12" y="12" width="26" height="26" rx="2" fill="#2a4a3a"/>
    <rect x="18" y="18" width="14" height="14" fill="#c9b46a"/>
    <path d="M16 12 v-5 M22 12 v-5 M28 12 v-5 M34 12 v-5 M16 38 v5 M22 38 v5 M28 38 v5 M34 38 v5 M12 16 h-5 M12 22 h-5 M12 28 h-5 M12 34 h-5 M38 16 h5 M38 22 h5 M38 28 h5 M38 34 h5" stroke="#c9b46a" stroke-width="2"/>
    <path d="M21 25 h8 M25 21 v8" stroke="#2a4a3a" stroke-width="1.5"/>`),
  l_thermal: () => svg(100, 50, `
    <rect x="22" y="10" width="56" height="30" rx="4" fill="#2a2a30"/>
    <circle cx="86" cy="25" r="11" fill="#1a1a1e"/><circle cx="86" cy="25" r="7" fill="#e86a2a"/><circle cx="86" cy="25" r="3.5" fill="#ffd04a"/>
    <rect x="28" y="16" width="30" height="18" fill="#3a1a5a"/><circle cx="43" cy="25" r="6" fill="#e86a2a"/><circle cx="43" cy="24" r="3" fill="#ffe06a"/>
    <path d="M8 18 h14 M8 32 h14" stroke="#555" stroke-width="3"/>`),
  l_vaccine: () => svg(50, 50, `
    <rect x="18" y="4" width="14" height="6" rx="1" fill="#2a6a9a"/>
    <rect x="16" y="10" width="18" height="34" rx="3" fill="#e8f6fa"/>
    <rect x="16" y="24" width="18" height="18" rx="2" fill="#6ad0e0" opacity="0.85"/>
    <path d="M20 16 h10" stroke="#e83a3a" stroke-width="3"/>`),
  l_coins: () => svg(50, 50, `
    <path d="M10 22 q15 -16 30 0 v14 q-15 10 -30 0 z" fill="#8a5a2a"/>
    <path d="M12 22 q13 -6 26 0" fill="none" stroke="#5a3a1a" stroke-width="2"/>
    <circle cx="16" cy="38" r="7" fill="#d8a830" stroke="#a07a18" stroke-width="1.4"/><circle cx="30" cy="40" r="7" fill="#e8b840" stroke="#a07a18" stroke-width="1.4"/><circle cx="40" cy="32" r="6" fill="#d8a830" stroke="#a07a18" stroke-width="1.4"/>`),
  l_egg: () => svg(100, 100, `
    <ellipse cx="50" cy="54" rx="30" ry="38" fill="#c83a4a"/>
    <path d="M22 44 q28 12 56 0 M20 62 q30 12 60 0" fill="none" stroke="#f0c840" stroke-width="4"/>
    <circle cx="36" cy="54" r="4" fill="#5ad0f0"/><circle cx="50" cy="56" r="4.5" fill="#f4f4f4"/><circle cx="64" cy="54" r="4" fill="#5ad0f0"/>
    <path d="M50 16 l4 6 h-8 z" fill="#f0c840"/><path d="M38 92 h24 l-4 -6 h-16 z" fill="#f0c840"/>
    <path d="M30 30 q6 -10 14 -12" fill="none" stroke="#ffd0d8" stroke-width="3" opacity="0.6"/>`),
  // boss-only valuables (src/bosses.js)
  l_cmdkey: () => svg(50, 50, `
    <path d="M14 4 Q25 14 36 4" fill="none" stroke="#9a9a90" stroke-width="1.6" stroke-dasharray="2 1.2"/>
    <rect x="11" y="10" width="28" height="34" rx="3" fill="#2a2c2e"/>
    <rect x="15" y="14" width="20" height="9" rx="1" fill="#8a1f1a"/>
    <path d="M17 18.5 h16" stroke="#f0bf5c" stroke-width="1.2" stroke-dasharray="2 1.4"/>
    <circle cx="25" cy="33" r="6" fill="none" stroke="#c9ced3" stroke-width="2"/>
    <path d="M25 30 v6 M22 33 h6" stroke="#c9ced3" stroke-width="1.4"/>`),
  l_optic: () => svg(100, 50, `
    <rect x="6" y="12" width="70" height="26" rx="4" fill="#2c3338"/>
    <rect x="12" y="17" width="26" height="16" rx="1.5" fill="#1a3a48"/>
    <path d="M14 25 h22 M25 19 v12" stroke="#6ad0f0" stroke-width="1.2" opacity=".8"/>
    <circle cx="25" cy="25" r="4" fill="none" stroke="#6ad0f0" stroke-width="1.2"/>
    <path d="M44 18 h26 M44 23 h20 M44 28 h24 M44 33 h14" stroke="#c9b46a" stroke-width="1.6"/>
    <path d="M76 18 h10 l8 4 v6 l-8 4 h-10 z" fill="#3c5a6a"/>
    <circle cx="90" cy="25" r="2.4" fill="#9fe8ff"/>`),
  // more boss loot (src/boss-roster.js, src/boss-raid.js)
  l_kongo: () => svg(50, 50, `
    <rect x="9" y="9" width="32" height="32" rx="4" fill="#2c2e2a"/>
    <rect x="5" y="16" width="4" height="18" fill="#4a4c44"/><rect x="41" y="16" width="4" height="18" fill="#4a4c44"/>
    <circle cx="25" cy="25" r="10" fill="#3a2a14"/><circle cx="25" cy="25" r="7" fill="#e0902a"/><circle cx="25" cy="25" r="3.2" fill="#ffe08a"/>
    <path d="M13 13 l5 5 M37 13 l-5 5 M13 37 l5 -5 M37 37 l-5 -5" stroke="#c88a2a" stroke-width="1.6"/>`),
  l_bossmedal: () => svg(50, 50, `
    <path d="M17 3 L25 18 L33 3" fill="none" stroke="#8a1f1a" stroke-width="6"/>
    <circle cx="25" cy="30" r="13" fill="#d9a441"/><circle cx="25" cy="30" r="9.5" fill="none" stroke="#7a5418" stroke-width="1.5"/>
    <path d="M25 22 l2.4 5.2 5.6 .5 -4.2 3.7 1.3 5.5 -5.1 -3 -5.1 3 1.3 -5.5 -4.2 -3.7 5.6 -.5 z" fill="#7a5418"/>`),
  // 「山鳴」の発破器 (灰沢ダム boss, src/boss-yamanari.js)
  l_yamanari: () => svg(50, 50, `
    <path d="M9 22 q-6 8 2 14 M41 22 q7 7 1 15" fill="none" stroke="#c9a227" stroke-width="1.8"/>
    <rect x="11" y="20" width="28" height="24" rx="2" fill="#6a4526"/><rect x="11" y="20" width="28" height="4" fill="#b08a3a"/><rect x="11" y="40" width="28" height="4" fill="#4a2f1a"/>
    <path d="M11 28 h28 M11 34 h28" stroke="#55371f" stroke-width="1"/>
    <rect x="23.4" y="7" width="3.2" height="14" fill="#c8ab58"/><rect x="14" y="4" width="22" height="4.6" rx="2.2" fill="#8a5a33"/><rect x="14" y="4" width="22" height="1.6" rx=".8" fill="#a87546"/>
    <rect x="17" y="27" width="16" height="9" rx="1" fill="#c8ab58" stroke="#7a5a1e" stroke-width=".8"/><text x="25" y="34" font-size="6.4" font-weight="700" text-anchor="middle" fill="#3a2a10" font-family="sans-serif">発破</text>
    <circle cx="14.5" cy="38" r="1.8" fill="#d9b45a"/><circle cx="35.5" cy="38" r="1.8" fill="#d9b45a"/>`),
  // 「鈴蘭」の調剤鞄 (北方研究施設 boss, src/boss-suzuran.js)
  l_suzuran: () => svg(50, 50, `
    <path d="M18 15 q0 -7 7 -7 t7 7" fill="none" stroke="#2c1c12" stroke-width="3"/>
    <path d="M9 22 q1 -7 8 -7 h16 q7 0 8 7 l2 17 q0 4 -4 4 h-28 q-4 0 -4 -4 z" fill="#4a2f1e"/><path d="M9 22 q1 -7 8 -7 h16 q7 0 8 7 z" fill="#6a4429"/><path d="M8.6 24 h32.8" stroke="#2c1c12" stroke-width="1.4"/>
    <rect x="22" y="20" width="6" height="7" rx="1" fill="#b08a3a"/><circle cx="25" cy="24" r="1" fill="#3a2a10"/>
    <rect x="11" y="29" width="7" height="11" rx="2" fill="#7fc23a"/><rect x="12.7" y="26.4" width="3.6" height="3.4" fill="#d8dcd4"/><rect x="32" y="29" width="7" height="11" rx="2" fill="#7cc8ec"/><rect x="33.7" y="26.4" width="3.6" height="3.4" fill="#d8dcd4"/>
    <path d="M25 40 V32 M25 33 q-4 -1 -4.5 2 M25 34 q4 -1 4.5 2" stroke="#9fb96a" stroke-width="1.1" fill="none"/><path d="M19 35 h3 l.6 2.6 h-4.2 z M28 36 h3 l.6 2.6 h-4.2 z" fill="#f1f3ea"/>`),
  // 「織女」の溶接針 (宇宙基地 boss, src/boss-orihime.js)
  l_orihime: () => svg(50, 50, `
    <path d="M12 44 C4 34 10 24 18 30" fill="none" stroke="#b5561c" stroke-width="2.4"/><path d="M12 38 L27 23 L32 28 L17 43 Q13 46 11 43 Q9 41 12 38 Z" fill="#c4c0b4"/><path d="M15 38.5 L27 26.5" stroke="#8d897e" stroke-width="1" stroke-dasharray="1.4 1.2"/><path d="M25 21 L29 17 L38 26 L34 30 Z" fill="#b5561c"/>
    <path d="M31.5 19.5 L38 13 L42 17 L35.5 23.5 Z" fill="#7d8386"/><path d="M38.5 13.5 L45 5.5 L41.7 16.6 Z" fill="#a9824a"/><circle cx="45" cy="5.5" r="4.6" fill="#ffb45a" opacity=".35"/><circle cx="45" cy="5.5" r="2.1" fill="#fff0cc"/><path d="M45 -1 v3 M51 5.5 h-3 M40.6 2 l1.7 1.6" stroke="#ffcf80" stroke-width="1"/>`),
  // 「堰守」の水門の札 (灰沢ダム boss, src/boss-sekimori.js)
  l_sekimori: () => svg(50, 50, `
    <path d="M25 12 C16 2 34 2 25 12" fill="none" stroke="#7a2f24" stroke-width="2.2"/><path d="M13 14 L18 9 H32 L37 14 V44 Q37 46 35 46 H15 Q13 46 13 44 Z" fill="#8a6234"/><path d="M13 14 L18 9 H32 L37 14 V44 Q37 46 35 46 H15 Q13 46 13 44 Z" fill="none" stroke="#c29a5e" stroke-width="1.4"/>
    <circle cx="25" cy="14" r="2.4" fill="#20160c"/><g stroke="#6d4a24" stroke-width="1" fill="none"><path d="M16 16 q2 14 0 28"/><path d="M33.6 15 q-1.6 15 .4 29"/></g>
    <g stroke="#2a170a" stroke-width="2.1" fill="none" stroke-linecap="square"><path d="M18 21 h5.4 v5.6 h-5.4 z M18 21 v19 M32 21 h-5.4 v5.6 h5.4 z M32 21 v19"/><path d="M20.6 31 h8.8 M20 35 h10 M23 31 v4 q0 3 -2.4 5 M27.4 31 v9"/></g>`),
  // 「白炎」の発射鍵 (天ノ岬射場 boss, src/boss-hakuen.js)
  l_hakuen: () => svg(50, 100, `
    <path d="M25 22 C2 4 48 4 25 22" fill="none" stroke="#8d9294" stroke-width="2" stroke-dasharray="2.4 1.3"/><circle cx="25" cy="34" r="13" fill="#b08a34"/><circle cx="25" cy="34" r="13" fill="none" stroke="#e6c670" stroke-width="1.6"/><circle cx="25" cy="25.4" r="2.8" fill="#1d1a12"/>
    <path d="M17 36 h16 M18.4 40 h13" stroke="#6c5118" stroke-width="1.6"/><path d="M16 31 l18 9" stroke="#6c5118" stroke-width="1"/><rect x="21.4" y="46" width="7.2" height="43" rx="1.6" fill="#b08a34"/><path d="M23 48 v39" stroke="#e6c670" stroke-width="1.2"/><path d="M28 74 h8 v5 h-4 v3 h4 v6 h-8 z" fill="#96722a"/><rect x="19.6" y="47" width="10.8" height="4" rx="1" fill="#8a6a28"/>
    <rect x="30" y="53" width="13" height="19" rx="1.4" fill="#a02a1e" transform="rotate(9 36 62)"/><path d="M33 59 l8 1.2 M32.4 63 l8 1.2 M32 67 l5 .8" stroke="#f0d8c8" stroke-width="1.1"/>`),
  // 「鱶」の兜の覗き窓 (灰浦港 boss, src/boss-fuka.js)
  l_fuka: () => svg(50, 50, `
    <circle cx="25" cy="25" r="20" fill="#7a4a24"/><circle cx="25" cy="25" r="20" fill="none" stroke="#c98a50" stroke-width="2"/><circle cx="25" cy="25" r="13.4" fill="#5a3416"/><circle cx="25" cy="25" r="11.8" fill="#22414a"/>
    <path d="M17 21 a10 10 0 0 1 9 -6" fill="none" stroke="#b8e4ea" stroke-width="2" stroke-linecap="round"/><g stroke="#d9b060" stroke-width="2"><path d="M20 14.4 v21.2 M25 13 v24 M30 14.4 v21.2"/></g>
    <g fill="#e2bd72"><circle cx="25" cy="8.4" r="1.9"/><circle cx="25" cy="41.6" r="1.9"/><circle cx="8.4" cy="25" r="1.9"/><circle cx="41.6" cy="25" r="1.9"/><circle cx="13.2" cy="13.2" r="1.9"/><circle cx="36.8" cy="13.2" r="1.9"/><circle cx="13.2" cy="36.8" r="1.9"/><circle cx="36.8" cy="36.8" r="1.9"/></g>
    <path d="M9 32 q3 5 7 7" fill="none" stroke="#5fa08c" stroke-width="1.8" stroke-linecap="round"/>`),
  // 「土竜」の信号灯 (霧ヶ崎旧市街 boss, src/boss-mogura.js)
  l_mogura: () => svg(50, 50, `
    <path d="M15 15 q0 -11 10 -11 t10 11" fill="none" stroke="#6d7276" stroke-width="2.4"/><path d="M18 14 l3 -6 h8 l3 6 z" fill="#8a6a2a"/>
    <rect x="12" y="14" width="26" height="28" rx="3" fill="#b08a3a"/><rect x="12" y="14" width="26" height="4" rx="2" fill="#d9b45a"/><rect x="10" y="41" width="30" height="5" rx="2" fill="#6a4e1a"/>
    <circle cx="25" cy="29" r="9.4" fill="#3a2a10"/><circle cx="25" cy="29" r="7.6" fill="#2fae78"/><path d="M19.5 26 a6.5 6.5 0 0 1 7 -4" fill="none" stroke="#d8ffe8" stroke-width="1.8" stroke-linecap="round"/>
    <rect x="37" y="23" width="5" height="12" rx="1.5" fill="#a02a1e"/><rect x="8" y="23" width="5" height="12" rx="1.5" fill="#a02a1e"/>`),
  // 「雷鳥」の遺品 (北方研究施設 boss, src/boss-raicho.js)
  l_raicho: () => svg(50, 50, `
    <path d="M25 3 v5" stroke="#b87a4a" stroke-width="4" stroke-linecap="round"/><ellipse cx="25" cy="9" rx="8" ry="2.6" fill="none" stroke="#c98a58" stroke-width="2"/><rect x="21" y="10" width="8" height="32" fill="#5a2f1c"/>
    <g fill="#8a4a2a"><path d="M13 19 q12 -9 24 0 q-2 3.4 -12 3.4 t-12 -3.4z"/><path d="M12 27 q13 -9 26 0 q-2 3.4 -13 3.4 t-13 -3.4z"/><path d="M11 35 q14 -9 28 0 q-2 3.4 -14 3.4 t-14 -3.4z"/></g><g fill="none" stroke="#e0a878" stroke-width="1.3" stroke-linecap="round"><path d="M17 17.4 q4 -2.6 8 -2.6"/><path d="M16 25.4 q4 -2.8 9 -2.8"/><path d="M15 33.4 q5 -2.8 10 -2.8"/></g>
    <rect x="18" y="41" width="14" height="5" rx="1.5" fill="#7d8488"/><path d="M41 6 l-5 8 h4 l-3 8" fill="none" stroke="#9fd0ff" stroke-width="1.8" stroke-linejoin="round"/>`),
  // 「夜光」の遺品 (灰浦港 boss, src/boss-yako.js)
  l_yako: () => svg(50, 50, `
    <rect x="9" y="5" width="32" height="40" rx="4" fill="#8f7a3c"/><rect x="9" y="5" width="32" height="40" rx="4" fill="none" stroke="#d8bc6a" stroke-width="1.6"/><circle cx="25" cy="25" r="15" fill="#5a6a5c"/><circle cx="25" cy="25" r="14" fill="#e8d890" opacity=".55"/>
    <g fill="none" stroke="#f6efc4" stroke-width="1.5"><circle cx="25" cy="25" r="13"/><circle cx="25" cy="25" r="10"/><circle cx="25" cy="25" r="7.2"/></g><circle cx="25" cy="25" r="4.4" fill="#fffbe0"/><path d="M15 20 a11 11 0 0 1 7 -6" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><g fill="#3a3018"><circle cx="13" cy="9" r="1.3"/><circle cx="37" cy="9" r="1.3"/><circle cx="13" cy="41" r="1.3"/><circle cx="37" cy="41" r="1.3"/></g>`),
  // 「羅針」の遺品 (宇宙基地 boss, src/boss-rashin.js)
  l_rashin: () => svg(50, 50, `
    <circle cx="25" cy="25" r="21" fill="#4a4e54"/><circle cx="25" cy="25" r="21" fill="none" stroke="#b9bec2" stroke-width="2"/><circle cx="25" cy="25" r="16.5" fill="#e0dccf"/><g stroke="#3a3c40" stroke-width="1.6"><path d="M25 9.6 v4 M25 36.4 v4 M9.6 25 h4 M36.4 25 h4"/></g><g stroke="#8a8c90" stroke-width="1"><path d="M14 14 l2 2 M36 14 l-2 2 M14 36 l2 -2 M36 36 l-2 -2"/></g>
    <g transform="rotate(32 25 25)"><path d="M25 11 l4 14 h-8z" fill="#b8332a"/><path d="M25 39 l4 -14 h-8z" fill="#5a6068"/></g><circle cx="25" cy="25" r="2.4" fill="#d8bc6a"/><path d="M12 19 a14 14 0 0 1 8 -8" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".8"/>`),
  // 「天秤」の遺品 (宇宙基地 boss, src/boss-tenbin.js)
  l_tenbin: () => svg(50, 50, `
    <defs><radialGradient id="gzTnb" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#8a8ac0"/><stop offset=".35" stop-color="#34344e"/><stop offset="1" stop-color="#0c0c14"/></radialGradient></defs><circle cx="25" cy="23" r="15" fill="url(#gzTnb)"/><ellipse cx="25" cy="23" rx="21" ry="6" fill="none" stroke="#a9a4e0" stroke-width="1.8" transform="rotate(-18 25 23)"/><path d="M11 18 a15 15 0 0 1 28 0" fill="none"/>
    <path d="M16 17 a11 11 0 0 1 6 -5" stroke="#d8d8ff" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M15 42 h20 l3 5 h-26z" fill="#7d8286"/><path d="M25 38.5 v4" stroke="#7d8286" stroke-width="3"/>`),
  // 「不知火」の遺品 (霧ヶ崎旧市街 boss, src/boss-shiranui.js)
  l_shiranui: () => svg(50, 50, `
    <path d="M25 30 v18" stroke="#6a4526" stroke-width="3"/><path d="M25 3 l7 7 l-7 7 l-7 -7z" fill="#e6dcc2"/><path d="M25 3 l7 7 l-7 7 l-7 -7z" fill="none" stroke="#2a2622" stroke-width="1.4"/><circle cx="25" cy="10" r="2.6" fill="#a8321e"/><rect x="12" y="17" width="26" height="5" rx="1.5" fill="#2a2622"/><rect x="12" y="18.6" width="26" height="1.6" fill="#a8321e"/>
    <g fill="#e6dcc2"><path d="M12.5 22 h3.2 l-1 17 h-3.4z"/><path d="M17 22 h3.2 l-.6 19 h-3.4z"/><path d="M21.6 22 h3 v20 h-3.4z"/><path d="M26 22 h3 l.6 20 h-3.4z"/><path d="M30.4 22 h3.2 l1 19 h-3.4z"/><path d="M34.8 22 h2.8 l1.6 17 h-3.4z"/></g><path d="M12 35 l3 .4 M20 38 h3 M31 38 h3.4" stroke="#b89a6a" stroke-width="2.4" opacity=".7"/>`),
  // 「熊蜂」の遺品 (灰沢ダム boss, src/boss-kumabachi.js)
  l_kumabachi: () => svg(50, 50, `
    <path d="M12 18 L26 6 L32 13 L24 19z" fill="#8f9698"/><path d="M28 9 L40 3" stroke="#b8bcbc" stroke-width="2"/><rect x="11" y="18" width="18" height="27" rx="2.5" fill="#a9aeae"/><rect x="11" y="18" width="18" height="4" fill="#6f7678"/><path d="M14 24 v18" stroke="#dfe4e4" stroke-width="1.8" stroke-linecap="round"/><path d="M20 30 q4 2 7 0" stroke="#6f7678" stroke-width="2" fill="none"/>
    <path d="M30 22 L41 19 V44 L30 41z" fill="#8a5a2e"/><path d="M30 26 L41 23.5 M30 31 L41 30 M30 36 L41 37" stroke="#4a2c14" stroke-width="1.4"/><path d="M41 19 h3 v25 h-3z" fill="#c29a5e"/><g><ellipse cx="42" cy="10" rx="3.4" ry="2.4" fill="#d8a42c"/><path d="M41 8 v4 M43.4 8 v4" stroke="#201a10" stroke-width="1.2"/><ellipse cx="41" cy="6.6" rx="2.6" ry="1.3" fill="#e8f0f0" opacity=".8"/></g>`),
  // 「野分」の遺品 (天ノ岬射場 boss, src/boss-nowaki.js)
  l_nowaki: () => svg(50, 50, `
    <path d="M25 20 v20" stroke="#9aa0a0" stroke-width="3"/><path d="M16 46 h18 l-3 -6 h-12z" fill="#3a4146"/><g stroke="#aeb4b4" stroke-width="2"><path d="M25 19 L9 25"/><path d="M25 19 L41 25"/><path d="M25 19 L25 7"/></g><ellipse cx="25" cy="19" rx="4" ry="3" fill="#2f3539"/>
    <g fill="#b5361f"><path d="M4 21 a7 7 0 0 0 9 11 z"/><path d="M46 21 a7 7 0 0 1 -9 11 z"/><path d="M18 3.5 a7 6 0 0 0 14 0 z"/></g><g fill="#5a1a10"><ellipse cx="8.5" cy="26.5" rx="7" ry="2.4" transform="rotate(51 8.5 26.5)"/><ellipse cx="41.5" cy="26.5" rx="7" ry="2.4" transform="rotate(-51 41.5 26.5)"/><ellipse cx="25" cy="3.8" rx="7" ry="2.1"/></g><path d="M6 40 q6 -3 11 0 M33 36 q6 -3 12 0" fill="none" stroke="#9fc8da" stroke-width="1.5" stroke-linecap="round"/>`),
  // 「鳶」の遺品 (天ノ岬射場 boss, src/boss-tobi.js)
  l_tobi: () => svg(50, 50, `
    <path d="M25 13 v24" stroke="#8d9494" stroke-width="5" stroke-linecap="round"/><circle cx="25" cy="8" r="5" fill="none" stroke="#a9afaf" stroke-width="2.6"/><rect x="21" y="15" width="8" height="6" rx="1.5" fill="#c9541c"/>
    <g fill="none" stroke="#9aa1a1" stroke-width="4" stroke-linecap="round"><path d="M25 37 q-3 9 -11 7 q-9 -3 -8 -14"/><path d="M25 37 q3 9 11 7 q9 -3 8 -14"/></g><g fill="none" stroke="#6f7676" stroke-width="3.4" stroke-linecap="round"><path d="M25 37 q-1 6 -5 5 q-4 -2 -4 -9"/><path d="M25 37 q1 6 5 5 q4 -2 4 -9"/></g><g fill="#c6caca"><path d="M3.4 31 L6.5 22 L9 31z"/><path d="M41 31 L43.5 22 L46.6 31z"/></g><path d="M25 3 q8 -4 13 1 q4 5 9 1" fill="none" stroke="#7a7f7f" stroke-width="1.8"/>`),
  // 「零時」の遺品 (天ノ岬射場 boss, src/boss-reiji.js)
  l_reiji: () => svg(50, 50, `
    <path d="M9 1 Q14 9 20 12 M41 1 Q36 9 30 12" fill="none" stroke="#4a4030" stroke-width="2.4" stroke-linecap="round"/><rect x="21.5" y="5" width="7" height="6" rx="1.6" fill="#8a6a2c"/><circle cx="25" cy="4.4" r="3" fill="none" stroke="#c9a04a" stroke-width="1.8"/>
    <circle cx="25" cy="28.5" r="19" fill="#a8823a"/><circle cx="25" cy="28.5" r="17" fill="#5c4518"/><circle cx="25" cy="28.5" r="15.6" fill="#ded9c6"/>
    <g stroke="#23252c" stroke-width="1.7"><path d="M40.6 28.5h-3.2M9.4 28.5h3.2M25 44.1v-3.2"/></g><path d="M25 12.9v4.4" stroke="#b02a1a" stroke-width="2.6"/><g stroke="#5b5c60" stroke-width="1"><path d="M32.8 15l-1.3 2.2M38.5 20.7l-2.2 1.3M38.5 36.3l-2.2-1.3M32.8 42l-1.3-2.2M17.2 42l1.3-2.2M11.5 36.3l2.2-1.3M11.5 20.7l2.2 1.3M17.2 15l1.3 2.2"/></g>
    <path d="M25 29 L24.4 19.5" stroke="#23252c" stroke-width="2.6" stroke-linecap="round"/><path d="M25 30 L24.8 15.8" stroke="#23252c" stroke-width="1.6" stroke-linecap="round"/><path d="M27.4 30.3 L13.9 20.4" stroke="#b02a1a" stroke-width="1.1" stroke-linecap="round"/><circle cx="25" cy="28.5" r="1.9" fill="#a8823a"/><path d="M14 22 A13 13 0 0 1 24 15 L17 38 A13 13 0 0 1 14 22z" fill="#fff" opacity=".22"/>`),
  // 「木霊」の遺品 (灰沢ダム boss, src/boss-kodama.js): the steel rod with its worn ear piece of beech
  l_kodama: () => svg(50, 50, `
    <path d="M6.5 45.5 L30 20" stroke="#5e6664" stroke-width="4.2" stroke-linecap="round"/><path d="M6 44.6 L29.4 19.4" stroke="#c9cfca" stroke-width="1.5" stroke-linecap="round"/><path d="M2.6 49 L7.6 46.6 L5.4 44.4z" fill="#8b9390"/>
    <path d="M18.5 32.5 L29.5 20.6" stroke="#4a2a14" stroke-width="7.4" stroke-linecap="butt"/><path d="M17.9 31.9 L28.7 20.2" stroke="#8a5429" stroke-width="2.6"/><path d="M16.2 30.6 L20.8 35 M27 18.6 L31.8 23" stroke="#c79c46" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M29.2 18.2 Q30.6 12.2 32 8 L43.6 18.4 Q38.4 20 32.4 21.4z" fill="#8e5d2a"/><path d="M30.6 17.8 Q31.8 12.6 32.8 9.6 L36 12.4 Q33.4 15.6 31.8 19z" fill="#c08a4c"/>
    <ellipse cx="38.2" cy="12.6" rx="10.2" ry="5.2" transform="rotate(42 38.2 12.6)" fill="#b98144"/><ellipse cx="38.9" cy="11.8" rx="8" ry="3.7" transform="rotate(42 38.9 11.8)" fill="#7a4c20"/><ellipse cx="38.4" cy="12.2" rx="3" ry="1.5" transform="rotate(42 38.4 12.2)" fill="#2a180a"/>
    <g fill="none" stroke="#8fa08c" stroke-width="1.4" stroke-linecap="round" opacity=".8"><path d="M11.5 48 a8 8 0 0 0 -2 -6.5"/><path d="M16 48.4 a13 13 0 0 0 -3.4 -10.4"/></g>`),
  // 「雪崩」の遺品 (北方研究施設 boss, src/boss-nadare.js): an amber turning lamp on its black foot, snow on the base
  l_nadare: () => svg(50, 50, `
    <path d="M1 15 L16 20 V30 L1 33z" fill="#ffc862" opacity=".30"/><path d="M49 13 L34 20 V30 L49 35z" fill="#ffc862" opacity=".30"/>
    <ellipse cx="25" cy="45" rx="19" ry="3.6" fill="#0c0d0d" opacity=".5"/><path d="M8 37 H42 L44 43 Q44 46 40 46 H10 Q6 46 6 43z" fill="#25282a"/><path d="M8 37 H42 L42.8 39.4 H7.2z" fill="#4b5052"/><path d="M12 33.4 H38 V37.6 H12z" fill="#8f9696"/><path d="M12 33.4 H38 V34.8 H12z" fill="#d3d8d6"/>
    <path d="M14 33.6 V16 Q14 5.5 25 5.5 Q36 5.5 36 16 V33.6z" fill="#b8610f"/><path d="M16 33.6 V16.4 Q16 7.4 25 7.4 Q34 7.4 34 16.4 V33.6z" fill="#e0881e"/>
    <path d="M19.6 29.5 Q17.6 21 22 14.6 L28.6 16.4 Q25.6 22 27.4 29.5z" fill="#fff0c0"/><path d="M19.6 29.5 Q17.6 21 22 14.6 L24 15.2 Q20.6 21.6 22.4 29.5z" fill="#c9cfcc"/><circle cx="27" cy="22" r="3.2" fill="#fffbe6"/><path d="M19 29.4 H31.4 V33.6 H19z" fill="#5a3410"/>
    <g stroke="#8a460a" stroke-width=".9" opacity=".7"><path d="M14.6 13.6 H35.4 M14 19 H36 M14 24.4 H36 M14 29.8 H36"/></g><path d="M17.8 28 V16 Q18 10.6 22.4 9" fill="none" stroke="#ffe6ae" stroke-width="1.7" stroke-linecap="round"/>
    <path d="M6 44.6 Q9 40.6 13.6 42.2 Q17 39.8 21 43 Q23 44.4 22.4 46 H8 Q5.4 46 6 44.6z" fill="#dfe8ee"/><path d="M31 46 Q32.6 42.6 36.6 43.4 Q40.6 41.4 43.6 44.8 L43 46z" fill="#c8d5de"/><g fill="#9aa0a0"><circle cx="27" cy="41.6" r="1.1"/><circle cx="31" cy="41.6" r="1.1"/></g>`),
  // 「大錨」の遺品 (灰浦港 boss, src/boss-ikari.js): one stud link of an anchor chain, forged, rust in the crown, strokes of a chisel inside
  l_ikari: () => svg(50, 50, `
    <g transform="rotate(-32 25 25)"><ellipse cx="26" cy="27.4" rx="21.5" ry="14.6" fill="#0c0d0d" opacity=".5"/>
    <path fill-rule="evenodd" d="M16 10.5 H34 Q47 10.5 47 25 Q47 39.5 34 39.5 H16 Q3 39.5 3 25 Q3 10.5 16 10.5z M17 18.6 Q10.8 18.6 10.8 25 Q10.8 31.4 17 31.4 H33 Q39.2 31.4 39.2 25 Q39.2 18.6 33 18.6z" fill="#3d3f3f"/>
    <path d="M16 12.6 H34 Q44.8 12.6 44.9 24" fill="none" stroke="#a4a7a2" stroke-width="2.2" stroke-linecap="round"/><path d="M5.2 25 Q5.4 12.8 16 12.6" fill="none" stroke="#7b7e7a" stroke-width="2.2"/>
    <path d="M5.4 27 Q6.6 37.2 16 37.4 H34 Q43 37.2 44.6 28" fill="none" stroke="#1f2121" stroke-width="2.6"/>
    <path d="M40.5 15.4 Q45.4 19.6 45 26.5 L40.4 25.6 Q40.6 20.6 36.6 17.6z" fill="#8a4a22" opacity=".8"/><path d="M7.6 34 Q4.4 30.6 4.6 26 L9.6 26.4 Q9.8 29.6 12.2 31.6z" fill="#7a3d1c" opacity=".75"/>
    <path d="M21.6 17 H28.4 L27.6 22.4 V27.6 L28.4 33 H21.6 L22.4 27.6 V22.4z" fill="#55585a"/><path d="M22.8 17.6 H24.4 L24 22.4 V27.6 L24.4 32.4 H22.8 L23.3 27.6 V22.4z" fill="#a9aca6"/>
    <g stroke="#d8d2bd" stroke-width="1" stroke-linecap="round"><path d="M13.4 34 v3 M15.6 34 v3 M17.8 34 v3 M20 34 v3 M12.4 36.8 L21 34.2 M30 34 v3 M32.2 34 v3 M34.4 34.4 v1.5"/></g></g>`),
  // 「幻灯」の遺品 (霧ヶ崎旧市街 boss, src/boss-gento.js): a reel of film in its round brass tin, the first metre pulled out
  l_gento: () => svg(50, 50, `
    <ellipse cx="25" cy="28.5" rx="20.5" ry="17.5" fill="#4a3516"/><ellipse cx="25" cy="26" rx="20.5" ry="17.5" fill="#8d6c2c"/><ellipse cx="25" cy="26" rx="18.8" ry="15.9" fill="#c39a4a"/><ellipse cx="25" cy="26.4" rx="17.4" ry="14.6" fill="#2a1e14"/>
    <ellipse cx="25" cy="26" rx="16" ry="13.3" fill="#a9ada6"/><ellipse cx="25" cy="26" rx="16" ry="13.3" fill="none" stroke="#dde0da" stroke-width="1"/>
    <g fill="#3a2415"><path d="M25 14.6 Q30.4 14.6 33 17.2 L28.4 21.6 Q26.9 20.5 25 20.5 Q23.1 20.5 21.6 21.6 L17 17.2 Q19.6 14.6 25 14.6z"/><path d="M36 20.4 Q38.7 24.4 37.5 29 L30.6 27.8 Q31 25.4 29.9 23.7z"/><path d="M34.6 33.4 Q31.6 36.6 27 37.2 L26.2 31.3 Q28.4 31 29.6 29.9z"/><path d="M23 37.2 Q18.4 36.6 15.4 33.4 L20.4 29.9 Q21.6 31 23.8 31.3z"/><path d="M12.5 29 Q11.3 24.4 14 20.4 L20.1 23.7 Q19 25.4 19.4 27.8z"/></g>
    <ellipse cx="25" cy="26" rx="3.6" ry="3" fill="#c39a4a"/><ellipse cx="25" cy="26" rx="1.4" ry="1.2" fill="#22180f"/>
    <path d="M38 33 Q44 36 42 41 Q39 46.5 30 44.5 Q22 43 15 46.5" fill="none" stroke="#1d130c" stroke-width="6.4" stroke-linecap="butt"/><path d="M38 33 Q44 36 42 41 Q39 46.5 30 44.5 Q22 43 15 46.5" fill="none" stroke="#c98f3c" stroke-width="2.9" stroke-dasharray="3.4 1"/><path d="M38 33 Q44 36 42 41 Q39 46.5 30 44.5 Q22 43 15 46.5" fill="none" stroke="#f0dcae" stroke-width="5.4" stroke-dasharray="0.8 1.4" opacity=".28"/>`),
  // 「黒潮」の真鍮六分儀 (灰浦港 boss, src/boss-roster.js)
  l_kuroshio: () => svg(50, 50, `
    <path d="M10 38 A 22 22 0 0 1 40 38" fill="none" stroke="#b08a3a" stroke-width="4"/>
    <path d="M11.5 36 A 20 20 0 0 1 38.5 36" fill="none" stroke="#e8cf8a" stroke-width="1" stroke-dasharray="1.2 1.8"/>
    <path d="M25 8 L12 37 M25 8 L38 37" stroke="#8a6a2a" stroke-width="2.6"/>
    <circle cx="25" cy="8" r="3" fill="#d9b45a" stroke="#6a4e1a" stroke-width="1"/>
    <path d="M25 8 L31 37" stroke="#3a3a36" stroke-width="1.6"/>
    <rect x="13" y="17" width="16" height="4.4" rx="1.4" fill="#2c3036" transform="rotate(-14 21 19)"/>
    <circle cx="13.4" cy="21" r="2.2" fill="#6ad0f0" opacity=".85"/>
    <rect x="22" y="25" width="6" height="5" rx="1" fill="#4a5a6a"/>`),
  // ---- 宇宙基地「灰ノ海」 (src/maps/space-game.js)
  l_moonrock: () => svg(50, 50, `
    <path d="M9 31 L13 18 L24 10 L37 13 L43 26 L38 38 L24 42 L13 39 Z" fill="#77746d"/>
    <path d="M13 18 L24 10 L37 13 L29 21 L18 23 Z" fill="#a3a097"/><path d="M29 21 L37 13 L43 26 L38 38 L31 31 Z" fill="#5f5c56"/><path d="M18 23 L29 21 L31 31 L24 42 L13 39 L9 31 Z" fill="#838078"/>
    <g fill="#4a4843"><ellipse cx="18" cy="31" rx="2.4" ry="1.8"/><ellipse cx="25" cy="27" rx="1.6" ry="1.2"/><ellipse cx="24" cy="35" rx="2" ry="1.5"/><circle cx="36" cy="25" r="1.4"/><circle cx="25" cy="15.5" r="1.3"/><circle cx="31" cy="15" r="1"/></g>
    <g fill="#d8d6cf"><circle cx="15" cy="27" r=".7"/><circle cx="21" cy="38" r=".7"/><circle cx="27.5" cy="31" r=".6"/><circle cx="20" cy="19" r=".7"/></g>`),
  l_moonice: () => svg(50, 100, `
    <rect x="13" y="12" width="24" height="76" rx="6" fill="#d5d9db"/><rect x="13" y="12" width="24" height="13" rx="5" fill="#3b434a"/><rect x="13" y="76" width="24" height="12" rx="5" fill="#3b434a"/>
    <rect x="17" y="30" width="16" height="41" rx="4" fill="#1a2a34"/><path d="M19 69 V38 l3 -5 4 3 3 -3 2 5 V69 Z" fill="#9fd6ee"/><path d="M22 66 V42 l2 -4 v28 Z" fill="#e4f6ff" opacity=".85"/><path d="M28 66 V46 l1.6 -4 v24 Z" fill="#cdeefc" opacity=".7"/>
    <g fill="#6d6a62"><circle cx="21" cy="60" r=".9"/><circle cx="27" cy="54" r=".8"/><circle cx="25" cy="64" r=".7"/><circle cx="29" cy="60" r=".7"/></g>
    <rect x="16" y="16" width="18" height="4" rx="1" fill="#6fb8d8"/><path d="M8 20 q-3 30 0 60" fill="none" stroke="#c8601c" stroke-width="2"/>`),
  l_he3: () => svg(50, 100, `
    <rect x="21" y="4" width="8" height="8" rx="1.5" fill="#c9a14a"/><rect x="17" y="10" width="16" height="6" rx="2" fill="#7d8389"/>
    <rect x="11" y="16" width="28" height="74" rx="9" fill="#d9a21c"/><rect x="11" y="16" width="9" height="74" rx="5" fill="#f0c860" opacity=".6"/><rect x="33" y="18" width="6" height="70" rx="3" fill="#8a6414" opacity=".5"/>
    <rect x="13" y="36" width="24" height="30" rx="2" fill="#17181a"/><text x="25" y="50" text-anchor="middle" font-size="13" font-weight="800" fill="#ffd66a" font-family="sans-serif">He</text><text x="25" y="61" text-anchor="middle" font-size="9" font-weight="700" fill="#ffd66a" font-family="sans-serif">3</text>
    <path d="M12 74 h26" stroke="#17181a" stroke-width="3" stroke-dasharray="4 3"/>`),
  l_spacefood: () => svg(50, 50, `
    <path d="M8 11 h34 l-1.6 28 h-30.8 Z" fill="#c4c9cc"/><path d="M8 11 h34 l-.3 5 h-33.4 Z" fill="#9aa1a6"/><path d="M12 18 l4 20 M22 17 l-1 21 M34 18 l-3 20" stroke="#e8ecee" stroke-width="1.3" opacity=".8"/>
    <rect x="14" y="20" width="22" height="14" rx="1.5" fill="#f1efe6"/><rect x="14" y="20" width="22" height="4" fill="#27507e"/><text x="25" y="31.6" text-anchor="middle" font-size="7" font-weight="700" fill="#2a2c2e" font-family="sans-serif">宇宙食</text><rect x="22" y="6" width="6" height="6" rx="1" fill="#d8dcde" stroke="#6d7479" stroke-width="1"/>`),
  l_visor: () => svg(100, 50, `
    <path d="M12 26 Q14 8 50 7 Q86 8 88 26 Q86 43 50 44 Q14 43 12 26 Z" fill="#d9dcdd"/><path d="M19 26 Q21 13 50 12 Q79 13 81 26 Q79 39 50 39 Q21 39 19 26 Z" fill="#b57a1e"/>
    <path d="M21 25 Q24 14 50 13.5 Q74 14 78 22 Q60 19 40 22 Q28 24 21 25 Z" fill="#f2c965" opacity=".9"/><path d="M30 34 Q50 38 72 33" fill="none" stroke="#7a4c10" stroke-width="2"/><circle cx="15" cy="26" r="3" fill="#7d8389"/><circle cx="85" cy="26" r="3" fill="#7d8389"/>`),
  l_gesshoku: () => svg(50, 50, `
    <circle cx="25" cy="25" r="20" fill="#2a2731"/><circle cx="25" cy="25" r="20" fill="none" stroke="#4a4654" stroke-width="2"/><circle cx="25" cy="25" r="14.5" fill="#07060a"/>
    <circle cx="25" cy="25" r="13.4" fill="none" stroke="#ff4a1c" stroke-width="2.2"/><circle cx="25" cy="25" r="15.2" fill="none" stroke="#ff8a3a" stroke-width="1" opacity=".55"/><path d="M14 17 Q19 11 27 11" fill="none" stroke="#ffd0a0" stroke-width="1.6" opacity=".9"/><rect x="21" y="43" width="8" height="4" rx="1" fill="#7d8389"/>`),
};

function cashIcon() {
  return svg(50, 50, `
    <rect x="6" y="16" width="36" height="20" rx="2" fill="#4e6b3a" transform="rotate(-8 24 26)"/>
    <rect x="8" y="18" width="36" height="20" rx="2" fill="#6b8f4e"/>
    <rect x="22" y="18" width="6" height="20" fill="#d9c58a" opacity="0.9"/>
    <text x="15" y="33" font-size="14" font-weight="700" fill="#1d2a14" font-family="sans-serif">₵</text>`);
}

/** 修理キット: hard case with a plate (armor) or a helmet shell (helmet) on the lid. */
function repairKitIcon(d) {
  const body = d.kit === 'helmet' ? '#3d4a5a' : '#4a4a3a';
  const mark = d.kit === 'helmet'
    ? '<path d="M17 30 q8 -14 16 0 z" fill="#c8ccd0"/>'
    : '<path d="M19 21 h12 l2 4 v8 q-8 4 -16 0 v-8 z" fill="#c8ccd0"/>';
  return svg(50, 50, `<rect x="7" y="13" width="36" height="28" rx="3" fill="${body}"/><rect x="7" y="13" width="36" height="5" fill="#2a2c2e"/>
    <rect x="20" y="9" width="10" height="5" rx="1.5" fill="none" stroke="#2a2c2e" stroke-width="2"/>${mark}
    <path d="M35 34 l5 -5 m-2 7 l5 -5" stroke="#d9a441" stroke-width="2"/>`);
}

function genericIcon() {
  return svg(50, 50, `<rect x="10" y="12" width="30" height="26" rx="2"/><path d="M10 20 h30" stroke="${SHADE}" stroke-width="3"/>`);
}

// ---------------- weapon + attachments ----------------
// Anchor points (icon units) of each mod slot, and the built-in parts a mod replaces.
const STOCK_RE = /^\s*<path d=\"M[^\"]*Z\"\/>\s*<path d=\"M[^\"]*Z\" fill=\"[^\"]*\"\/>/;
const WANCH = {
  pistol: { W: 100, H: 50, rail: [50, 9], muz: [89, 14.5, 9], grip: null, mag: [24, 46], magBuiltin: null, sightBuiltin: null, stock: [14, 21, 8], tac: [70, 25, 'down'] },
  smg: { W: 150, H: 100, rail: [68, 27], muz: [144, 41.25, 6], grip: [101, 52], mag: [86, 52], magBuiltin: '<path d="M80 52 h11 l3 33 h-11 z"/>', sightBuiltin: null, stock: [31, 34, 17], tac: [117, 47, 'down'], stockBuiltin: /^\s*<path d=\"M[^\"]*Z\"\/>\s*<path d=\"M[^\"]*Z\" fill=\"[^\"]*\"\/>/ },
  rifle: { W: 200, H: 100, rail: [80, 31], muz: [196, 44.5, 9], grip: [143, 54], mag: [99, 57], magBuiltin: '<path d="M91 57 h16 l7 30 q0.5 2 -1.5 2.5 l-12 2 z"/>', sightBuiltin: `<path d="M66 20 h24 v11 h-24 z"/><circle cx="70" cy="25.5" r="3" fill="${SHADE}"/>`, stock: [42, 38, 19], tac: [130, 37, 'up'], stockBuiltin: /^\s*<path d=\"M[^\"]*Z\"\/>\s*<path d=\"M[^\"]*Z\" fill=\"[^\"]*\"\/>/ },
  shotgun: { W: 200, H: 50, rail: [67, 12], muz: [196, 15.5, 5], grip: [131, 31], mag: [170, 22.5], magBuiltin: null, sightBuiltin: null, stock: [46, 14, 13], tac: [164, 25, 'down'], stockBuiltin: /^\s*<path d=\"M[^\"]*Z\"\/>\s*<path d=\"M[^\"]*Z\" fill=\"[^\"]*\"\/>/ },
  dmr: { W: 250, H: 100, rail: [100, 38], muz: [246, 46.5, 12], grip: [162, 56], mag: [111, 59], magBuiltin: '<path d="M102 59 h18 v19 h-18 z"/>',
    sightBuiltin: /<path d="M60 18 h12 v14 h-12 z"\/>[\s\S]*?<path d="M74 26 h54"[^>]*\/>/, stock: [55, 34, 24], tac: [180, 56, 'down'], stockBuiltin: /^\s*<path d=\"M[^\"]*Z\"\/>\s*<path d=\"M[^\"]*Z\" fill=\"[^\"]*\"\/>/ },  revolver: { W: 100, H: 50, rail: [60, 13], muz: [92, 16.5, 7], grip: null, mag: null, magBuiltin: null, sightBuiltin: null, stock: null, tac: [70, 25, 'down'] },
  pdw: { W: 100, H: 100, rail: [48, 27], muz: [96, 41, 5], grip: [74, 47], mag: [43, 68], magBuiltin: '<path d="M37 68 h12 l1 22 h-12 z"/>', sightBuiltin: null, stock: [22, 33, 10], tac: [81, 47, 'down'], stockBuiltin: STOCK_RE },
  battle: { W: 250, H: 100, rail: [95, 30], muz: [240, 44, 10], grip: [165, 54], mag: [108, 57], magBuiltin: '<path d="M100 57 h18 l3 24 h-18 z"/>', sightBuiltin: '<rect x="56" y="23" width="7" height="7"/>', stock: [50, 37, 19], tac: [178, 54, 'down'], stockBuiltin: STOCK_RE },
  sniper: { W: 250, H: 100, rail: [100, 40], muz: [246, 48, 10], grip: [150, 56], mag: [98, 56], magBuiltin: '<path d="M90 56 h16 v9 h-16 z"/>',
    sightBuiltin: /<path d="M64 22 h10 v14 h-10 z"\/>[\s\S]*?<rect x="116" y="33" width="6" height="7"\/>/, stock: [58, 40, 16], tac: [166, 56, 'down'], stockBuiltin: STOCK_RE },
  lmg: { W: 250, H: 100, rail: [84, 21], muz: [242, 44.5, 10], grip: [156, 55], mag: null, magBuiltin: null, sightBuiltin: '<rect x="58" y="14" width="5" height="7"/>', stock: [48, 36, 22], tac: [172, 55, 'down'], stockBuiltin: STOCK_RE },
  autoshot: { W: 200, H: 100, rail: [80, 29], muz: [194, 39, 8], grip: [140, 55], mag: null, magBuiltin: null, sightBuiltin: '<rect x="50" y="21" width="7" height="8"/>', stock: [44, 37, 19], tac: [152, 55, 'down'], stockBuiltin: STOCK_RE },
};

// ---------------- melee (tip to the right) ----------------
const STEEL = '#c9ced3', BRASS = '#b8893c', HEAT = '#ff6a1a';
const MELEE = {
  knife: () => svg(100, 50, `
    <rect x="6" y="19.5" width="31" height="11" rx="3"/><rect x="3" y="18.5" width="5" height="13" rx="1.5"/>
    <path d="M12 21 v8 M18 21 v8 M24 21 v8 M30 21 v8" stroke="${SHADE}" stroke-width="1.4"/>
    <rect x="37" y="14" width="4" height="22" rx="1"/>
    <path d="M41 18 H82 Q90 19 96 24 Q86 31.5 70 31.5 H41 Z"/>
    <path d="M42 29.5 H70 Q84 29.5 93 24.5" stroke="${STEEL}" stroke-width="1.2" fill="none" opacity=".7"/>`),
  karambit: () => svg(100, 50, `
    <circle cx="13" cy="25" r="7.5" fill="none" stroke="${C}" stroke-width="4"/>
    <path d="M19 20 H48 V31 H19 Z"/>
    <path d="M25 31 q2.5 -3 5 0 M32 31 q2.5 -3 5 0 M39 31 q2.5 -3 5 0" stroke="${SHADE}" stroke-width="1.4" fill="none"/>
    <path d="M47 19 Q78 13 94 43 Q74 27 47 30 Z"/>
    <path d="M49 28.5 Q74 26 92 41" stroke="#ff2a44" stroke-width="1.8" fill="none"/><path d="M22 21 H45" stroke="#ff2a44" stroke-width="1.2"/>`),
  // butterfly knife: open, the two handles a little apart like wings, cells cut through them
  balisong: () => svg(100, 50, `
    <path d="M44 19.5 L10 11.5 Q4 11 3 15.5 L3.5 19.5 L43 26 Z" fill="#5b6390"/><path d="M44 30.5 L10 38.5 Q4 39 3 34.5 L3.5 30.5 L43 24 Z" fill="#5b6390"/>
    <path d="M36 21.6 l-6.5 -2.6 q-1.6 2.6 1 3.5 Z M27.5 19.8 l-7 -2.8 q-1.8 2.8 1 3.8 Z M18 17.8 l-7.5 -3 q-2 3 1.2 4.1 Z M36 28.4 l-6.5 2.6 q-1.6 -2.6 1 -3.5 Z M27.5 30.2 l-7 2.8 q-1.8 -2.8 1 -3.8 Z M18 32.2 l-7.5 3 q-2 -3 1.2 -4.1 Z" fill="${SHADE}"/>
    <path d="M42 18.5 H72 Q86 19.5 97 25.5 Q87 32 74 32 H42 Z"/><path d="M50 30.2 H74 Q85 30 94 26" stroke="${STEEL}" stroke-width="1.3" fill="none" opacity=".8"/><path d="M73 20.4 Q85 21.2 93 25" stroke="${SHADE}" stroke-width="1" fill="none"/>
    <circle cx="44" cy="21" r="2.3" fill="${STEEL}"/><circle cx="44" cy="29" r="2.3" fill="${STEEL}"/>`),
  tanto: () => svg(100, 50, `
    <rect x="5" y="19" width="34" height="12" rx="2"/>
    <path d="M9 19 l5 12 M15 19 l5 12 M21 19 l5 12 M27 19 l5 12 M33 19 l5 12" stroke="${SHADE}" stroke-width="1.6"/>
    <rect x="2" y="20" width="5" height="10" rx="1"/><rect x="38" y="16" width="4" height="18" rx="1"/>
    <path d="M42 18.5 H90 L96 21.5 L88 31.5 H42 Z"/>
    <path d="M44 21.5 H89" stroke="#9b5cff" stroke-width="1.3"/>
    <path d="M42 30 H87.5 L94.5 22" stroke="#9b5cff" stroke-width="1.8" fill="none"/>`),
  bowie: () => svg(100, 50, `
    <rect x="6" y="18.5" width="32" height="13" rx="3" fill="#6b4428"/>
    <circle cx="14" cy="25" r="1.6" fill="${BRASS}"/><circle cx="22" cy="25" r="1.6" fill="${BRASS}"/><circle cx="30" cy="25" r="1.6" fill="${BRASS}"/>
    <rect x="2" y="17.5" width="6" height="15" rx="2" fill="${BRASS}"/><rect x="38" y="10" width="4" height="30" rx="1.5" fill="${BRASS}"/>
    <path d="M42 16 H76 Q88 17 98 24.5 Q88 34 70 34 H42 Z"/>
    <path d="M44 19.5 H74" stroke="#ffbe40" stroke-width="2.2"/>
    <path d="M43 32 H70 Q86 32 95 25.5" stroke="${STEEL}" stroke-width="1.3" fill="none" opacity=".75"/>`),
  machete: () => svg(150, 50, `
    <rect x="6" y="18.5" width="38" height="13" rx="3"/>
    <path d="M13 18.5 v13 M20 18.5 v13 M27 18.5 v13 M34 18.5 v13" stroke="${SHADE}" stroke-width="2"/>
    <path d="M3 17 h6 v16 h-6 z"/><circle cx="8" cy="25" r="1.6" fill="${SHADE}"/>
    <rect x="43" y="16" width="3.5" height="18" rx="1"/>
    <path d="M47 19 L126 15 Q141 15 147 25 Q139 35 120 35 L47 31 Z"/>
    <path d="M48 29.5 L120 33 Q136 33 144.5 26" stroke="${STEEL}" stroke-width="1.4" fill="none" opacity=".75"/><path d="M52 21 L122 18 M58 24.5 L110 23 M64 27.5 L92 27" stroke="#7ff0ff" stroke-width="1.1"/>`),
  tomahawk: () => svg(100, 50, `
    <rect x="4" y="25" width="82" height="7" rx="2" fill="#3a2e26"/>
    <path d="M10 25 v7 M15 25 v7 M20 25 v7 M25 25 v7 M30 25 v7" stroke="#6d6450" stroke-width="2.6"/>
    <rect x="2" y="24" width="5" height="9" rx="1.5"/>
    <path d="M70 21 H86 L88 30 Q94 39 97 48 Q83 50 69 46 Q77 38 72 33 Z"/>
    <path d="M73 21 H84 L78.5 4 Z"/>
    <path d="M70.5 45 Q83 48.5 95.5 47" stroke="#ff6a1a" stroke-width="2.2" fill="none"/><path d="M76 30 l4 4 M80 37 l-3 4 M84 32 l3 5" stroke="#ff6a1a" stroke-width="1.2"/>`),
  hotblade: () => svg(100, 50, `
    <rect x="7" y="19.5" width="30" height="11" rx="2"/>
    <rect x="13" y="19" width="2" height="12" fill="${HEAT}"/><rect x="21" y="19" width="2" height="12" fill="${HEAT}"/><rect x="29" y="19" width="2" height="12" fill="${HEAT}"/>
    <path d="M2 21 l5 -2 v12 l-5 -2 z"/>
    <path d="M36 13 L43 15 L43 35 L36 37 Z"/>
    <path d="M43 17.5 L71 16.5 L97 24.5 L76 32 L43 32.5 Z"/>
    <path d="M43 32.5 L76 32 L97 24.5 L71 16.5" stroke="${HEAT}" stroke-width="1.8" fill="none" stroke-linejoin="round"/>
    <path d="M46 24.6 H80" stroke="${HEAT}" stroke-width="1.6" opacity=".9"/>`),
  // boss trophy breaching sledge (head to the right, striking face down, spike up)
  sledge: () => svg(150, 50, `
    <rect x="4" y="21" width="118" height="8" rx="2"/>
    <path d="M10 21 v8 M15 21 v8 M20 21 v8 M25 21 v8 M30 21 v8" stroke="#6d6450" stroke-width="2.6"/>
    <rect x="2" y="19.5" width="6" height="11" rx="1.5"/>
    <rect x="62" y="21" width="5" height="8" fill="#8a3a22"/><rect x="80" y="21" width="5" height="8" fill="#8a3a22"/>
    <rect x="116" y="9" width="26" height="30" rx="2"/>
    <rect x="115" y="14" width="28" height="5" fill="#8a3a22"/>
    <path d="M118 9 L129 1 L140 9 Z"/>
    <rect x="114" y="38" width="30" height="9" rx="2" fill="${STEEL}" opacity=".85"/>`),
};

function weaponIcon(d, mods) {
  const base = ((d.glb && WEAPON[d.glb]) || WEAPON[d.model] || WEAPON[d.cls] || WEAPON.rifle)();   // d.glb: own silhouette (bullpup 紅蜂)
  const A = d.glb && WEAPON[d.glb] ? WANCH[d.glb] : WEAPON[d.model] ? WANCH[d.model] : WANCH[d.cls];
  const list = mods ? Object.entries(mods).filter(([, m]) => m) : [];
  if (!A || !list.length) return base;
  let body = base.slice(base.indexOf('>') + 1, base.lastIndexOf('</svg>'));
  const M = {};
  for (const [slot, m] of list) M[slot] = def(m);
  let over = '';
  let maxX = A.W, maxY = A.H, minY = 0, minX = 0;
  const ACC = '#5c6168';
  // sight
  if (M.sight) {
    if (A.sightBuiltin) body = body.replace(A.sightBuiltin, '');
    const [x, y] = A.rail;
    if (M.sight.scope) {
      const L = M.sight.model === 'scope8' ? 46 : 34, r = M.sight.model === 'scope8' ? 7 : 5.5;
      over += `<rect x="${x - L / 2}" y="${y - 6}" width="${L}" height="6" fill="${ACC}"/>`
        + `<rect x="${x - 10}" y="${y - 5}" width="4" height="5"/><rect x="${x + 6}" y="${y - 5}" width="4" height="5"/>`
        + `<rect x="${x - L / 2}" y="${y - 12}" width="${L}" height="7" rx="3"/>`
        + `<rect x="${x - L / 2 - 4}" y="${y - 8.5 - r}" width="9" height="${r * 2}" rx="2.5"/>`
        + `<rect x="${x + L / 2 - 6}" y="${y - 8.5 - r - 1}" width="11" height="${r * 2 + 2}" rx="2.5"/>`
        + `<rect x="${x + L / 2 + 3}" y="${y - 8.5 - r + 1}" width="2" height="${r * 2 - 2}" fill="#3d7fa6"/>`;
      minY = Math.min(minY, y - 8.5 - r - 1);
    } else if (M.sight.model === 'prism') {
      over += `<rect x="${x - 11}" y="${y - 4}" width="22" height="4"/><rect x="${x - 9}" y="${y - 13}" width="16" height="9" rx="1.5"/><rect x="${x + 7}" y="${y - 12}" width="3" height="7" fill="#3d7fa6"/>`;
    } else if (M.sight.model === 'holo') {
      over += `<rect x="${x - 13}" y="${y - 4}" width="26" height="4"/><path d="M${x - 12} ${y - 4} V${y - 17} H${x + 12} V${y - 4}" fill="none" stroke="${C}" stroke-width="3"/>`
        + `<circle cx="${x}" cy="${y - 10}" r="1.8" fill="#ff3a2a"/>`;
    } else {
      over += `<rect x="${x - 10}" y="${y - 4}" width="20" height="4"/><path d="M${x - 7} ${y - 4} V${y - 12} Q${x - 7} ${y - 16} ${x - 3} ${y - 16} H${x + 3} Q${x + 7} ${y - 16} ${x + 7} ${y - 12} V${y - 4}" fill="none" stroke="${C}" stroke-width="3"/>`
        + `<circle cx="${x}" cy="${y - 9}" r="1.8" fill="#ff3a2a"/>`;
    }
  }
  // muzzle device
  if (M.muzzle) {
    const [x, y, h] = A.muz;
    if (M.muzzle.suppressed) {
      const L = d.cls === 'pistol' ? 26 : 38, hh = Math.max(h * 1.5, 9);
      over += `<rect x="${x - 2}" y="${y - hh / 2}" width="${L}" height="${hh}" rx="${hh * 0.3}"/>`
        + `<path d="M${x + L * 0.3} ${y - hh / 2} v${hh} M${x + L * 0.55} ${y - hh / 2} v${hh} M${x + L * 0.8} ${y - hh / 2} v${hh}" stroke="${SHADE}" stroke-width="1.4"/>`;
      maxX = Math.max(maxX, x + L);
    } else {
      const L = 14, hh = h * 1.3;
      over += `<rect x="${x - 1}" y="${y - hh / 2}" width="${L}" height="${hh}"/><path d="M${x + 4} ${y - hh / 2} v${hh} M${x + 8} ${y - hh / 2} v${hh}" stroke="${SHADE}" stroke-width="1.6"/>`;
      maxX = Math.max(maxX, x + L);
    }
  }
  // foregrip
  if (M.grip && A.grip) {
    const [x, y] = A.grip;
    over += M.grip.model === 'agrip'
      ? `<path d="M${x - 12} ${y} H${x + 10} L${x + 3} ${y + 11} L${x - 7} ${y + 7} Z" fill="#8a7a58"/>`
      : `<rect x="${x - 5}" y="${y - 1}" width="10" height="24" rx="3"/>`;
    maxY = Math.max(maxY, y + 24);
  }
  // magazine
  if (M.mag && A.mag) {
    const [x, y] = A.mag;
    if (M.mag.model === 'tube') {
      over += `<rect x="${x - 2}" y="${y - 2.5}" width="22" height="5"/>`;
    } else {
      if (A.magBuiltin) body = body.replace(A.magBuiltin, '');
      if (M.mag.model === 'drum') {
        over += `<rect x="${x - 7}" y="${y}" width="14" height="10"/><circle cx="${x + 1}" cy="${y + 24}" r="17"/><circle cx="${x + 1}" cy="${y + 24}" r="6" fill="${SHADE}"/>`;
        maxY = Math.max(maxY, y + 41);
      } else {
        const L = d.cls === 'pistol' ? 10 : 46, w = d.cls === 'pistol' ? 10 : 16;
        over += `<path d="M${x - w / 2} ${y} h${w} l${L * 0.22} ${L} h-${w} z"/><path d="M${x - w / 2 + 2} ${y + L * 0.7} h${w - 2}" stroke="${SHADE}" stroke-width="1.5"/>`;
        maxY = Math.max(maxY, y + L);
      }
    }
  }
  // stock
  if (M.stock && A.stock) {
    if (A.stockBuiltin) body = body.replace(A.stockBuiltin, '');
    const [x, y, h] = A.stock;
    const m = M.stock.model;
    if (m === 'stk_pistol') {
      over += `<path d="M${x} ${y + 2} L${x - 34} ${y + 1} M${x} ${y + h + 4} L${x - 34} ${y + h + 1}" stroke="${C}" stroke-width="3" fill="none"/><rect x="${x - 40}" y="${y - 3}" width="7" height="${h + 12}" rx="2"/>`;
      minX = Math.min(minX, x - 40);
    } else if (m === 'stk_adj') {
      over += `<rect x="${x - 26}" y="${y + 3}" width="26" height="6"/><path d="M${x - 14} ${y} L${x - 38} ${y} L${x - 38} ${y + h + 10} L${x - 31} ${y + h + 10} L${x - 14} ${y + h - 2} Z" fill="#8a7a58"/><rect x="${x - 41}" y="${y - 1}" width="4" height="${h + 12}"/>`;
      minX = Math.min(minX, x - 41);
    } else if (m === 'stk_heavy') {
      over += `<path d="M${x} ${y - 2} L${x - 42} ${y - 3} L${x - 42} ${y + h + 14} L${x - 30} ${y + h + 14} L${x - 15} ${y + h + 2} L${x} ${y + h + 2} Z"/><rect x="${x - 32}" y="${y - 8}" width="22" height="6"/><path d="M${x - 36} ${y + 4} L${x - 8} ${y + 4}" stroke="${SHADE}" stroke-width="3"/>`;
      minX = Math.min(minX, x - 42); minY = Math.min(minY, y - 8); maxY = Math.max(maxY, y + h + 14);
    } else {
      over += `<path d="M${x} ${y} L${x - 38} ${y + 1} L${x - 38} ${y + h + 12} L${x - 30} ${y + h + 12} L${x - 16} ${y + h} L${x} ${y + h} Z"/><path d="M${x - 32} ${y + 6} L${x - 6} ${y + 5}" stroke="${SHADE}" stroke-width="2.5"/>`;
      minX = Math.min(minX, x - 38); maxY = Math.max(maxY, y + h + 12);
    }
  }
  // tactical device
  if (M.tactical && A.tac) {
    const [x, y, dir] = A.tac;
    const m = M.tactical.model, w = m === 'combo' ? 22 : 18, h = m === 'combo' ? 9 : 7;
    const ty0 = dir === 'up' ? y - h : y;
    over += `<rect x="${x - w / 2}" y="${ty0}" width="${w}" height="${h}" rx="${m === 'light' ? 3 : 1.5}"/>`;
    if (M.tactical.light) over += `<rect x="${x + w / 2 - 1}" y="${ty0 + 1}" width="2.5" height="${h - 2}" fill="#efe6c0"/>`;
    if (M.tactical.laser) over += `<circle cx="${x + w / 2}" cy="${ty0 + (M.tactical.light ? h - 2 : h / 2)}" r="1.7" fill="#ff3a2a"/>`;
    if (dir === 'up') minY = Math.min(minY, ty0); else maxY = Math.max(maxY, ty0 + h);
  }
  // shrink to keep everything inside the item's footprint
  const spanX = maxX - minX, spanY = maxY - minY;
  const sc = Math.min(1, A.W / spanX, A.H / spanY);
  const tx = (A.W - spanX * sc) / 2 - minX * sc, ty = (A.H - spanY * sc) / 2 - minY * sc;
  return svg(A.W, A.H, `<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${sc.toFixed(4)})">${body}${over}</g>`);
}

// ============================================================
// Per-item icon overrides (keyed by item id) so every distinct item has its own silhouette.
// ============================================================
const GOLD = '#d9a441';
const lamellar = (x, y, w, h, nx, ny, lace) => {
  let s = '';
  const cw = w / nx, ch = h / ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) s += `<rect x="${(x + i * cw + 0.8).toFixed(1)}" y="${(y + j * ch + 0.6).toFixed(1)}" width="${(cw - 1.6).toFixed(1)}" height="${(ch - 1.2).toFixed(1)}" rx="1" fill="${SHADE}"/>`;
  for (let j = 0; j <= ny; j++) s += `<path d="M${x} ${(y + j * ch).toFixed(1)} h${w}" stroke="${lace}" stroke-width="1.6"/>`;
  return s;
};
const VEST_BASE = '<path d="M18 4 L34 2 L50 22 L66 2 L82 4 L86 30 L92 104 Q92 112 84 112 L16 112 Q8 112 8 104 L14 30 Z"/>';
const wrapArmor = (b) => svg(150, 150, `<g transform="translate(25 18)">${b}</g>`);

const ARMOR_ID = {
  ar_plate: () => wrapArmor(`${VEST_BASE}
    <path d="M26 24 h48 v46 q0 16 -24 26 q-24 -10 -24 -26 z" fill="${SHADE}"/>
    <path d="M31 30 h38 v40 q0 11 -19 19 q-19 -8 -19 -19 z" fill="none" stroke="${HI}" stroke-width="2.4"/>
    <path d="M10 88 h80 v18 h-80 z" fill="${SHADE}"/>
    <path d="M24 88 v18 M38 88 v18 M62 88 v18 M76 88 v18" stroke="${HI}" stroke-width="2"/>
    <path d="M22 8 L32 24 M78 8 L68 24" stroke="${SHADE}" stroke-width="3"/>`),
  ar_patrol: () => wrapArmor(`${VEST_BASE}
    <path d="M50 24 v84" stroke="${SHADE}" stroke-width="2.4" stroke-dasharray="4 3"/>
    <rect x="18" y="62" width="26" height="22" rx="2" fill="${SHADE}"/><rect x="56" y="62" width="26" height="22" rx="2" fill="${SHADE}"/>
    <path d="M18 70 h26 M56 70 h26" stroke="${HI}" stroke-width="2"/>
    <path d="M16 8 h20 l-2 10 h-18 z M64 8 h20 l2 10 h-18 z" fill="${SHADE}"/>
    <circle cx="30" cy="40" r="6.5" fill="none" stroke="${GOLD}" stroke-width="2.2"/><circle cx="30" cy="40" r="2" fill="${GOLD}"/>
    <rect x="62" y="34" width="10" height="16" rx="2" fill="${SHADE}"/><path d="M67 34 v-8" stroke="${SHADE}" stroke-width="2.4"/>`),
  ar_police: () => wrapArmor(`${VEST_BASE}
    <rect x="18" y="30" width="64" height="26" rx="2" fill="${SHADE}"/>
    <text x="50" y="50" font-size="19" font-weight="900" text-anchor="middle" fill="rgba(255,255,255,0.88)" font-family="sans-serif">警察</text>
    <path d="M18 62 h64" stroke="#4a8fd8" stroke-width="3"/>
    <rect x="18" y="68" width="20" height="30" rx="2" fill="${SHADE}"/><rect x="62" y="68" width="20" height="30" rx="2" fill="${SHADE}"/>
    <rect x="41" y="68" width="18" height="30" rx="2" fill="none" stroke="${HI}" stroke-width="2"/>
    <path d="M22 8 L30 28 M78 8 L70 28" stroke="${SHADE}" stroke-width="3"/>`),
  ar_scout: () => wrapArmor(`
    <path d="M-4 24 L12 20 L14 78 L-2 74 Z M104 24 L88 20 L86 78 L102 74 Z"/>
    <path d="M-2 36 h14 M-2 48 h14 M-2 60 h14 M88 36 h14 M88 48 h14 M88 60 h14" stroke="${SHADE}" stroke-width="2"/>
    <path d="M24 6 L36 4 L50 20 L64 4 L76 6 L80 28 L82 100 Q82 108 74 108 L26 108 Q18 108 18 100 L20 28 Z"/>
    <path d="M30 34 h40 v30 h-40 z" fill="${SHADE}"/><path d="M34 40 h32" stroke="${HI}" stroke-width="2"/>
    <path d="M26 72 h14 v22 h-14 z M60 72 h14 v22 h-14 z" fill="${SHADE}"/>
    <path d="M22 100 h56" stroke="#8aa070" stroke-width="3"/>`),
  ar_bastion: () => wrapArmor(`
    <path d="M-6 22 Q-4 2 20 4 L22 34 L-2 40 Z M106 22 Q104 2 80 4 L78 34 L102 40 Z"/>
    <path d="M-6 44 h24 v14 h-24 z M82 44 h24 v14 h-24 z M-4 62 h20 v14 h-20 z M84 62 h20 v14 h-20 z"/>
    <path d="M-6 51 h24 M82 51 h24 M-4 69 h20 M84 69 h20" stroke="${SHADE}" stroke-width="1.6"/>
    <path d="M28 -4 L50 8 L72 -4 L76 14 L50 26 L24 14 Z"/>
    <path d="M16 10 L34 6 L50 24 L66 6 L84 10 L88 30 L94 104 Q94 112 86 112 L14 112 Q6 112 6 104 L12 30 Z"/>
    <path d="M18 32 h64 v22 h-64 z M16 56 h68 v24 h-68 z M14 82 h72 v24 h-72 z" fill="${SHADE}"/>
    <path d="M18 43 h64 M16 68 h68 M14 94 h72" stroke="${HI}" stroke-width="2.4"/>
    <path d="M50 30 v76" stroke="${C}" stroke-width="3"/>`),
  ar_samurai: () => wrapArmor(`
    <path d="M-8 14 h26 v16 h-26 z M-8 32 h26 v16 h-26 z M-6 50 h24 v16 h-24 z M82 14 h26 v16 h-26 z M82 32 h26 v16 h-26 z M82 50 h24 v16 h-24 z"/>
    <path d="M-8 22 h26 M-8 40 h26 M-6 58 h24 M82 22 h26 M82 40 h26 M82 58 h24" stroke="#9a2a22" stroke-width="2.4"/>
    <path d="M14 6 L34 3 L50 18 L66 3 L86 6 L90 30 L94 100 Q94 108 86 108 L14 108 Q6 108 6 100 L10 30 Z"/>
    ${lamellar(14, 30, 72, 52, 9, 5, '#9a2a22')}
    <path d="M12 86 h76 l-4 22 h-68 z" fill="${SHADE}"/>
    <path d="M18 92 h64 M20 100 h60" stroke="#9a2a22" stroke-width="2"/>
    <path d="M50 22 v84" stroke="#9a2a22" stroke-width="3"/><circle cx="50" cy="56" r="4.5" fill="${GOLD}"/>
    <path d="M20 8 L34 28 M80 8 L66 28" stroke="#9a2a22" stroke-width="3"/>`),
  ar_asura: () => wrapArmor(`
    <path d="M-10 26 Q-8 4 20 4 L18 40 L-4 44 Z M110 26 Q108 4 80 4 L82 40 L104 44 Z"/>
    <path d="M-12 14 l8 -14 l6 14 z M112 14 l-8 -14 l-6 14 z" />
    <path d="M-6 46 h22 v14 h-22 z M-4 62 h20 v14 h-20 z M-2 78 h18 v14 h-18 z M84 46 h22 v14 h-22 z M84 62 h20 v14 h-20 z M84 78 h18 v14 h-18 z"/>
    <path d="M-6 53 h22 M-4 69 h20 M84 53 h22 M84 69 h20" stroke="${SHADE}" stroke-width="1.8"/>
    <path d="M18 2 L34 0 L50 18 L66 0 L82 2 L86 30 L92 104 Q92 112 84 112 L16 112 Q8 112 8 104 L14 30 Z"/>
    <path d="M24 28 h22 v26 h-22 z M54 28 h22 v26 h-22 z M22 58 h56 v18 h-56 z M24 80 h22 v22 h-22 z M54 80 h22 v22 h-22 z" fill="${SHADE}"/>
    <circle cx="50" cy="66" r="9" fill="#ff7a30"/><circle cx="50" cy="66" r="4.5" fill="#ffe0a0"/>
    <path d="M50 22 v36 M50 76 v34" stroke="#ff7a30" stroke-width="2.4"/>
    <path d="M28 120 h44 v8 q-22 8 -44 0 z"/>`),
  ar_crimson: () => wrapArmor(`
    <path d="M-10 26 Q-8 4 20 4 L18 40 L-4 44 Z M110 26 Q108 4 80 4 L82 40 L104 44 Z"/>
    <path d="M-6 46 h22 v14 h-22 z M-4 62 h20 v14 h-20 z M84 46 h22 v14 h-22 z M84 62 h20 v14 h-20 z"/>
    <path d="M18 2 L34 0 L50 18 L66 0 L82 2 L86 30 L92 104 Q92 112 84 112 L16 112 Q8 112 8 104 L14 30 Z"/>
    <path d="M24 28 h22 v26 h-22 z M54 28 h22 v26 h-22 z M22 58 h56 v18 h-56 z M24 80 h22 v22 h-22 z M54 80 h22 v22 h-22 z" fill="${SHADE}"/>
    <path d="M50 30 Q38 48 50 62 Q62 48 50 30 Z M50 44 Q44 54 50 62 Q56 54 50 44 Z" fill="#ff3a2a"/>
    <path d="M50 22 v8 M50 76 v34 M-6 53 h22 M84 53 h22" stroke="#d8281e" stroke-width="2.6"/>
    <path d="M28 120 h44 v8 q-22 8 -44 0 z"/>`),
};

// ---- helmets (100x100) ----
const DOME = '<path d="M12 64 Q10 22 50 18 Q90 22 88 64 L88 70 L76 70 L72 60 L28 60 L24 70 L12 70 Z"/>';
const HELMET_ID = {
  hm_bump: () => svg(100, 100, `${DOME}
    <path d="M20 46 Q50 34 80 46" stroke="${SHADE}" stroke-width="3" fill="none"/>
    <rect x="44" y="20" width="12" height="9" fill="${SHADE}"/>
    <path d="M14 56 h10 v10 h-10 z M76 56 h10 v10 h-10 z" fill="${SHADE}"/>`),
  hm_ball: () => svg(100, 100, `
    <path d="M10 62 Q8 18 50 14 Q92 18 90 62 L92 80 Q92 88 84 88 L78 88 L76 64 L24 64 L22 88 L16 88 Q8 88 8 80 Z"/>
    <path d="M12 52 Q50 40 88 52 L88 58 Q50 46 12 58 Z" fill="${SHADE}"/>
    <rect x="42" y="14" width="16" height="12" rx="2" fill="${SHADE}"/>
    <path d="M24 66 L28 92 Q50 100 72 92 L76 66" fill="none" stroke="${SHADE}" stroke-width="3"/>
    <circle cx="50" cy="40" r="3" fill="${HI}"/>`),
  hm_cap: () => svg(100, 100, `
    <path d="M16 62 Q14 22 50 20 Q86 22 84 62 Z"/>
    <path d="M50 20 V62 M32 26 Q28 44 30 62 M68 26 Q72 44 70 62" stroke="${SHADE}" stroke-width="2" fill="none"/>
    <circle cx="50" cy="19" r="4.5"/>
    <path d="M10 62 H90 Q96 62 96 68 Q70 82 50 82 Q30 82 4 68 Q4 62 10 62 Z"/>
    <path d="M14 68 Q50 80 86 68" stroke="${SHADE}" stroke-width="2.6" fill="none"/>
    <rect x="38" y="36" width="24" height="12" rx="2" fill="${SHADE}"/>`),
  hm_fast: () => svg(100, 100, `
    <path d="M14 58 Q12 20 50 16 Q88 20 86 58 L84 66 L74 62 L70 52 L30 52 L26 62 L16 66 Z"/>
    <path d="M30 52 Q24 70 18 66 M70 52 Q76 70 82 66" stroke="${SHADE}" stroke-width="2.4" fill="none"/>
    <rect x="6" y="40" width="9" height="22" rx="2"/><rect x="85" y="40" width="9" height="22" rx="2"/>
    <path d="M8 46 h5 M8 51 h5 M8 56 h5 M87 46 h5 M87 51 h5 M87 56 h5" stroke="${SHADE}" stroke-width="1.6"/>
    <rect x="38" y="18" width="24" height="14" rx="3" fill="${SHADE}"/><path d="M44 32 v7 h12 v-7" fill="${SHADE}"/>
    <path d="M24 42 Q50 30 76 42" stroke="${SHADE}" stroke-width="2.4" fill="none"/>`),
  hm_maska: () => svg(100, 100, `
    <path d="M14 56 Q12 14 50 10 Q88 14 86 56 L84 70 Q80 88 66 94 L50 98 L34 94 Q20 88 16 70 Z"/>
    <path d="M22 36 Q50 28 78 36 L76 48 L24 48 Z" fill="${SHADE}"/>
    <path d="M26 41 H44 M56 41 H74" stroke="rgba(255,255,255,0.45)" stroke-width="3" stroke-linecap="round"/>
    <path d="M38 62 H62 M38 69 H62 M40 76 H60 M42 83 H58" stroke="${SHADE}" stroke-width="2.6"/>
    <path d="M50 48 V60" stroke="${SHADE}" stroke-width="3"/>
    <circle cx="22" cy="62" r="2" fill="${HI}"/><circle cx="78" cy="62" r="2" fill="${HI}"/>`),
  hm_heavy: () => svg(100, 100, `${DOME}
    <path d="M20 46 Q50 34 80 46" stroke="${SHADE}" stroke-width="3" fill="none"/>
    <rect x="44" y="20" width="12" height="9" fill="${SHADE}"/>
    <rect x="6" y="40" width="9" height="26" rx="2"/><rect x="85" y="40" width="9" height="26" rx="2"/>
    <path d="M22 58 L78 58 L74 86 Q50 94 26 86 Z" fill="rgba(140,170,170,0.45)" stroke="${C}" stroke-width="2.5"/>
    <path d="M32 66 L44 62 M32 74 L56 66" stroke="rgba(255,255,255,0.5)" stroke-width="2"/>`),
  hm_kongo: () => svg(100, 100, `
    <path d="M16 20 Q22 4 34 12 M84 20 Q78 4 66 12" fill="none" stroke="${GOLD}" stroke-width="4" stroke-linecap="round"/>
    <path d="M12 58 Q10 16 50 12 Q90 16 88 58 L86 76 Q80 92 50 98 Q20 92 14 76 Z"/>
    <path d="M18 40 L50 34 L82 40 L78 56 L50 62 L22 56 Z" fill="${SHADE}"/>
    <path d="M24 46 L44 44 M76 46 L56 44" stroke="#e0902a" stroke-width="4" stroke-linecap="round"/>
    <path d="M50 14 V34" stroke="${GOLD}" stroke-width="4"/><circle cx="50" cy="24" r="4" fill="${GOLD}"/>
    <path d="M34 72 L50 80 L66 72 M38 84 L50 90 L62 84" stroke="${SHADE}" stroke-width="3" fill="none"/>
    <circle cx="20" cy="66" r="2.4" fill="${GOLD}"/><circle cx="80" cy="66" r="2.4" fill="${GOLD}"/>`),
  hm_crimson: () => svg(100, 100, `
    <path d="M20 22 Q8 6 22 2 M80 22 Q92 6 78 2" fill="none" stroke="#e0402a" stroke-width="4" stroke-linecap="round"/>
    <path d="M12 58 Q10 16 50 12 Q90 16 88 58 L86 76 Q80 92 50 98 Q20 92 14 76 Z"/>
    <path d="M18 40 L50 34 L82 40 L78 56 L50 62 L22 56 Z" fill="${SHADE}"/>
    <path d="M24 47 L44 44 M76 47 L56 44" stroke="#ff4a30" stroke-width="4" stroke-linecap="round"/>
    <path d="M50 12 Q42 24 50 36 Q58 24 50 12 Z" fill="#ff3a2a"/>
    <path d="M34 72 L50 80 L66 72 M38 84 L50 90 L62 84" stroke="${SHADE}" stroke-width="3" fill="none"/>
    <circle cx="20" cy="66" r="2.4" fill="#e0402a"/><circle cx="80" cy="66" r="2.4" fill="#e0402a"/>`),
};

// ---- backpacks / rigs ----
const BAG_ID = {
  bp_sling: (d) => fitIcon(d, 100, 100, `
    <path d="M70 0 L84 0 L34 84 L20 84 Z"/>
    <path d="M18 40 Q18 30 28 30 H74 Q84 30 84 40 V78 Q84 88 74 88 H28 Q18 88 18 78 Z"/>
    <path d="M18 46 H84 Q82 58 51 58 Q20 58 18 46 Z" fill="${SHADE}"/>
    <rect x="44" y="55" width="14" height="8" rx="2" fill="${SHADE}"/>
    <path d="M26 72 h50" stroke="${HI}" stroke-width="3"/>`),
  bp_large: (d) => fitIcon(d, 100, 100, `
    <rect x="30" y="0" width="40" height="9" rx="4"/>
    <rect x="12" y="8" width="76" height="12" rx="6" fill="#8a7a58"/>
    <path d="M24 16 Q24 10 32 10 H68 Q76 10 76 16 V90 Q76 96 70 96 H30 Q24 96 24 90 Z"/>
    <path d="M26 20 H74 V38 Q50 44 26 38 Z" fill="${SHADE}"/>
    <rect x="30" y="50" width="40" height="30" rx="3" fill="${SHADE}"/><path d="M30 58 h40" stroke="${HI}" stroke-width="2"/>
    <path d="M6 30 h18 v50 h-18 z M76 30 h18 v50 h-18 z"/>
    <path d="M9 40 h12 M9 52 h12 M79 40 h12 M79 52 h12" stroke="${SHADE}" stroke-width="2"/>
    <rect x="22" y="94" width="56" height="6" rx="3" fill="#8a7a58"/>`),
};
const RIG_ID = {
  rig_tac: (d) => fitIcon(d, 100, 50, `
    <path d="M18 0 L28 8 M82 0 L72 8" stroke="${C}" stroke-width="5" stroke-linecap="round"/>
    <path d="M4 6 h92 v40 q0 3 -3 3 h-86 q-3 0 -3 -3 z"/>
    ${[0, 1, 2, 3].map((i) => `<rect x="${7 + i * 14}" y="10" width="12" height="34" rx="2" fill="${SHADE}"/><path d="M${8.5 + i * 14} 17 h9" stroke="${HI}" stroke-width="2"/>`).join('')}
    <rect x="65" y="14" width="28" height="28" rx="3" fill="${SHADE}"/><path d="M68 22 h22" stroke="${HI}" stroke-width="2"/>`),
  rig_assault: (d) => fitIcon(d, 100, 50, `
    <path d="M2 4 h96 v42 q0 2 -2 2 h-92 q-2 0 -2 -2 z"/>
    <rect x="4" y="7" width="22" height="19" rx="2" fill="${SHADE}"/><rect x="4" y="28" width="22" height="18" rx="2" fill="${SHADE}"/>
    ${[0, 1, 2, 3].map((i) => `<rect x="${30 + i * 17}" y="7" width="14" height="39" rx="2" fill="${SHADE}"/><path d="M${32 + i * 17} 15 h10 M${32 + i * 17} 24 h10 M${32 + i * 17} 33 h10" stroke="${HI}" stroke-width="1.6"/>`).join('')}
    <path d="M28 1 v5 M45 1 v5 M62 1 v5 M79 1 v5 M28 47 v3 M45 47 v3 M62 47 v3 M79 47 v3" stroke="${C}" stroke-width="2.2"/>`),
  rig_raider: (d) => {
    const hex = (cx, cy, r) => `<path d="M${cx + r} ${cy} L${cx + r / 2} ${cy + r * 0.87} L${cx - r / 2} ${cy + r * 0.87} L${cx - r} ${cy} L${cx - r / 2} ${cy - r * 0.87} L${cx + r / 2} ${cy - r * 0.87} Z" fill="${SHADE}" stroke="#d9a441" stroke-width="1.2"/>`;
    let h = '';
    for (let i = 0; i < 6; i++) h += hex(14 + i * 14.4, 15, 7.4) + hex(21.2 + i * 14.4, 28, 7.4) + (i < 5 ? '' : '') ;
    for (let i = 0; i < 6; i++) h += hex(14 + i * 14.4, 41, 7.4);
    return fitIcon(d, 100, 50, `<path d="M2 2 h96 v46 H2 z"/>${h}`);
  },
  rig_spider: (d) => fitIcon(d, 100, 50, `
    <path d="M30 24 Q14 4 2 10 M30 28 Q12 26 2 34 M32 32 Q16 44 6 48 M34 20 Q24 2 14 2 M70 24 Q86 4 98 10 M70 28 Q88 26 98 34 M68 32 Q84 44 94 48 M66 20 Q76 2 86 2" stroke="${C}" stroke-width="3.6" fill="none" stroke-linecap="round"/>
    <ellipse cx="50" cy="26" rx="22" ry="20"/>
    <circle cx="50" cy="9" r="7.5"/>
    <path d="M50 14 V44 M38 20 L50 30 L62 20" stroke="${GOLD}" stroke-width="2.6" fill="none"/>
    <rect x="35" y="30" width="12" height="13" rx="2" fill="${SHADE}"/><rect x="53" y="30" width="12" height="13" rx="2" fill="${SHADE}"/>
    <circle cx="47" cy="8" r="1.6" fill="#ff3a2a"/><circle cx="53" cy="8" r="1.6" fill="#ff3a2a"/>`),
  rig_crimson: (d) => fitIcon(d, 100, 50, `
    <path d="M2 6 Q2 2 8 2 H92 Q98 2 98 6 V44 Q98 48 92 48 H8 Q2 48 2 44 Z"/>
    <path d="M6 6 h28 v20 h-28 z M36 6 h28 v20 h-28 z M66 6 h28 v20 h-28 z" fill="${SHADE}"/>
    <path d="M6 29 h12 v17 h-12 z M20 29 h12 v17 h-12 z M34 29 h12 v17 h-12 z M48 29 h12 v17 h-12 z M62 29 h12 v17 h-12 z M76 29 h12 v17 h-12 z" fill="${SHADE}"/>
    <path d="M2 27 H98" stroke="#ff3a2a" stroke-width="2.4"/><path d="M35 4 V26 M65 4 V26" stroke="#d8281e" stroke-width="2"/>
    <circle cx="50" cy="15" r="4" fill="#ff3a2a"/>`),
};

// ---- mods ----
function scopeIcon(o) {
  const cy = 22, t = o.tube, ob = o.obj, x0 = 50 - o.len / 2, x1 = 50 + o.len / 2;
  let b = `<rect x="${x0}" y="${cy - t / 2}" width="${o.len}" height="${t}" rx="${t / 2.4}"/>`
    + `<path d="M${x0 - 3} ${cy - ob / 2} L${x0 + o.len * 0.2} ${cy - t / 2} V${cy + t / 2} L${x0 - 3} ${cy + ob / 2} Z"/>`
    + `<rect x="${x1 - o.len * 0.14}" y="${cy - t / 2 - 3}" width="${o.len * 0.14 + 3}" height="${t + 6}" rx="3"/>`
    + `<rect x="${50 - 14}" y="${cy + t / 2 - 1}" width="8" height="${o.mount}" rx="1"/><rect x="${50 + 8}" y="${cy + t / 2 - 1}" width="8" height="${o.mount}" rx="1"/>`;
  if (o.turret) b += `<rect x="${50 - 4}" y="${cy - t / 2 - 8}" width="9" height="9" rx="2"/>`;
  if (o.turret2) b += `<rect x="${50 + 7}" y="${cy - 4}" width="8" height="${t / 2 + 8}" rx="2" transform="translate(0 0)"/><rect x="${50 - 20}" y="${cy - t / 2 - 5}" width="8" height="6" rx="2"/>`;
  if (o.ring) b += `<rect x="${x1 - o.len * 0.34}" y="${cy - t / 2 - 1.5}" width="${o.len * 0.1}" height="${t + 3}" rx="1.5" fill="${o.ringCol || SHADE}"/>`;
  if (o.lens) b += `<ellipse cx="${x0 - 1}" cy="${cy}" rx="2" ry="${ob / 2 - 2}" fill="${o.lens}"/>`;
  if (o.shade) b += `<rect x="${x0 - 9}" y="${cy - ob / 2 + 0.5}" width="8" height="${ob - 1}" rx="1" fill="${SHADE}"/>`;
  return svg(100, 50, b);
}
const thermalIcon = (long) => {
  const x0 = long ? 8 : 20, x1 = long ? 92 : 80;
  return svg(100, 50, `
    <rect x="${x0 + 10}" y="14" width="${x1 - x0 - 10}" height="22" rx="3"/>
    <circle cx="${x0 + 8}" cy="25" r="${long ? 15 : 12}"/><circle cx="${x0 + 8}" cy="25" r="${long ? 11 : 8.5}" fill="#e0702a"/><circle cx="${x0 + 8}" cy="25" r="${long ? 5 : 3.5}" fill="#3a1a0a"/>
    <rect x="${x1 - 8}" y="17" width="9" height="16" rx="3" fill="${SHADE}"/>
    <rect x="${x0 + 26}" y="6" width="${long ? 26 : 16}" height="10" rx="2"/><circle cx="${x0 + 34}" cy="11" r="2" fill="#ff6a3a"/>
    <path d="M${x0 + 20} 14 v22 M${x0 + 24} 14 v22" stroke="${SHADE}" stroke-width="1.4"/>
    <rect x="${x0 + 30}" y="35" width="10" height="7" rx="1"/><rect x="${x1 - 16}" y="35" width="10" height="7" rx="1"/>`);
};
function magIcon(o) {
  const cx = 25 + (o.cx || 0), w = o.w, c = o.curve, yb = o.len, ys = o.top || 6;
  let b = `<path d="M${cx - w / 2} ${ys} H${cx + w / 2} Q${cx + w / 2 + c * 0.25} ${ys + (yb - ys) * 0.5} ${cx + w / 2 + c} ${yb} H${cx - w / 2 + c} Q${cx - w / 2 + c * 0.25} ${ys + (yb - ys) * 0.5} ${cx - w / 2} ${ys} Z"/>`;
  b += `<path d="M${cx - w / 2 - 1} ${ys} H${cx + w / 2 + 1}" stroke="${SHADE}" stroke-width="2"/>`;
  for (let i = 1; i <= o.ribs; i++) { const t = i / (o.ribs + 1), y = ys + (yb - ys) * t, sx = c * t * t; b += `<path d="M${cx - w / 2 + sx + 1.5} ${y} H${cx + w / 2 + sx - 1.5}" stroke="${SHADE}" stroke-width="1.6"/>`; }
  b += `<rect x="${cx - w / 2 + c - 1}" y="${yb - 5}" width="${w + 2}" height="6" rx="1.5" fill="${o.pad || SHADE}"/>`;
  if (o.marks) for (let i = 0; i < o.marks; i++) b += `<rect x="${cx + w / 2 - 1.5 + c * 0.1}" y="${ys + 6 + i * 6}" width="4" height="3" fill="${o.markCol || '#d9a441'}"/>`;
  return svg(50, o.h || 100, b);
}
function suppIcon(o) {
  const cy = 25, x0 = 5, x1 = x0 + o.len, th = o.th;
  let b = `<rect x="${x0}" y="${cy - 3}" width="10" height="6" rx="1"/><rect x="${x0 + 8}" y="${cy - th / 2}" width="${o.len - 8}" height="${th}" rx="${Math.min(4, th / 3)}"/>`;
  for (let i = 1; i <= o.baf; i++) { const x = x0 + 8 + (o.len - 8) * (i / (o.baf + 1)); b += `<path d="M${x.toFixed(1)} ${cy - th / 2 + 1} v${th - 2}" stroke="${SHADE}" stroke-width="2"/>`; }
  b += `<rect x="${x1 - 5}" y="${cy - th / 2 - 1}" width="6" height="${th + 2}" rx="2"/><circle cx="${x1 + 1}" cy="${cy}" r="${Math.max(2, th / 5)}" fill="${SHADE}"/>`;
  if (o.band) b += `<rect x="${x0 + 12}" y="${cy - th / 2 - 0.5}" width="5" height="${th + 1}" fill="${o.band}"/>`;
  if (o.cone) b += `<path d="M${x1 - 12} ${cy - th / 2} L${x1 + 2} ${cy - 5} V${cy + 5} L${x1 - 12} ${cy + th / 2} Z" fill="${SHADE}"/>`;
  return svg(100, 50, b);
}
const MOD_ID = {
  md_4x: () => scopeIcon({ len: 62, tube: 11, obj: 15, mount: 5, turret: true, ring: true, lens: '#7fc8ff' }),
  md_lpvo6: () => scopeIcon({ len: 70, tube: 9, obj: 12, mount: 6, ring: true, ringCol: '#d9a441', lens: '#7fffa8' }),
  md_6x: () => scopeIcon({ len: 76, tube: 12, obj: 19, mount: 5, turret: true, turret2: true, ring: true, lens: '#7fc8ff' }),
  md_8x: () => scopeIcon({ len: 88, tube: 12, obj: 24, mount: 4, turret: true, turret2: true, ring: true, lens: '#9ad8ff' }),
  md_12x: () => scopeIcon({ len: 94, tube: 13, obj: 28, mount: 4, turret: true, turret2: true, ring: true, ringCol: '#d9a441', lens: '#b8e8ff', shade: true }),
  md_holo: () => svg(50, 50, `
    <rect x="6" y="36" width="38" height="8" rx="2"/>
    <rect x="9" y="8" width="32" height="30" rx="3"/>
    <rect x="13" y="12" width="24" height="20" rx="1.5" fill="rgba(120,200,255,0.35)" stroke="${SHADE}" stroke-width="1.5"/>
    <circle cx="25" cy="22" r="4.5" fill="none" stroke="#ff3a2a" stroke-width="1.4"/><circle cx="25" cy="22" r="1.1" fill="#ff3a2a"/>
    <rect x="7" y="31" width="5" height="8" fill="${SHADE}"/>`),
  md_th13: () => thermalIcon(false),
  md_th28: () => thermalIcon(true),
  md_fg_basic: () => svg(50, 50, `<rect x="8" y="14" width="34" height="8" rx="2"/><path d="M17 22 H33 L31 36 Q25 40 19 36 Z"/><path d="M20 28 h10" stroke="${SHADE}" stroke-width="2"/>`),
  md_mag556_40: () => magIcon({ w: 17, curve: 9, len: 92, ribs: 4, marks: 1 }),
  md_mag9s: () => magIcon({ w: 15, curve: 0, len: 94, ribs: 7, marks: 2, cx: -1 }),
  md_mag68_45: () => magIcon({ w: 24, curve: 14, len: 94, ribs: 5, marks: 2, markCol: '#c9a23a', pad: '#9a8040', cx: -3 }),
  md_mag762: () => magIcon({ w: 21, curve: 5, len: 84, ribs: 3, marks: 1, markCol: '#9fb87a', cx: -1 }),
  md_mag762_20: () => magIcon({ w: 23, curve: 11, len: 95, ribs: 6, marks: 2, markCol: '#e0902a', pad: '#e0902a', cx: -3 }),
  md_supp9: () => suppIcon({ len: 52, th: 14, baf: 2 }),
  md_supp556: () => suppIcon({ len: 64, th: 16, baf: 3 }),
  md_supp762: () => suppIcon({ len: 76, th: 19, baf: 4 }),
  md_supp68: () => suppIcon({ len: 82, th: 22, baf: 4, band: GOLD }),
  md_m7_supp: () => suppIcon({ len: 86, th: 22, baf: 5, band: GOLD }),
  md_m7_optic: () => scopeIcon({ len: 80, tube: 10, obj: 16, mount: 6, turret: true, ring: true, ringCol: GOLD, lens: '#ffd88a' }),
  md_m7_grip: () => svg(50, 50, `<rect x="7" y="10" width="36" height="9" rx="2"/><path d="M17 19 H33 L31 42 Q25 46 19 42 Z"/><path d="M19 26 h12 M19 32 h12" stroke="${GOLD}" stroke-width="2"/>`),
  md_m7_pg: () => svg(50, 50, `<path d="M11 8 H39 L37 16 L32 44 H17 L19 16 Z"/><rect x="35" y="12" width="11" height="5" rx="1.5"/><path d="M21 22 q8 3 0 8 q8 3 0 8" stroke="${GOLD}" stroke-width="2" fill="none"/>`),
  md_m7_stock: () => svg(100, 50, `<path d="M94 12 L16 12 L14 44 L28 44 L56 31 L94 31 Z"/><rect x="6" y="9" width="10" height="38" rx="4"/><rect x="20" y="4" width="34" height="7" rx="2" fill="${GOLD}"/><path d="M60 18 h28" stroke="${GOLD}" stroke-width="2"/>`),
  md_mrad_supp: () => suppIcon({ len: 90, th: 22, baf: 6, band: '#ff4a30' }),
  md_mrad_optic: () => scopeIcon({ len: 88, tube: 11, obj: 18, mount: 6, turret: true, turret2: true, ring: true, ringCol: '#ff4a30', lens: '#ff9a7a' }),
  md_mrad_grip: () => svg(50, 50, `<rect x="7" y="8" width="36" height="9" rx="2"/><path d="M17 17 H33 L31 36 H19 Z"/><path d="M19 36 L10 48 M31 36 L40 48" stroke="${C}" stroke-width="3" stroke-linecap="round"/><path d="M19 24 h12" stroke="#ff4a30" stroke-width="2"/>`),
  md_mrad_pg: () => svg(50, 50, `<path d="M11 8 H39 L37 16 L32 44 H17 L19 16 Z"/><rect x="35" y="12" width="11" height="5" rx="1.5"/><path d="M21 22 q8 3 0 8 q8 3 0 8" stroke="#ff4a30" stroke-width="2" fill="none"/>`),
  md_mrad_stock: () => svg(100, 50, `<path d="M94 12 L16 12 L14 44 L28 44 L56 31 L94 31 Z"/><rect x="6" y="9" width="10" height="38" rx="4"/><rect x="20" y="4" width="34" height="7" rx="2" fill="#ff4a30"/><path d="M60 18 h28" stroke="#ff4a30" stroke-width="2"/>`),
  md_supp84: () => suppIcon({ len: 92, th: 26, baf: 5, cone: true, band: '#b8453a' }),
  // 紅蜂 (w_kb) dedicated parts: crimson accents like the gun
  md_kb_supp: () => suppIcon({ len: 72, th: 19, baf: 4, band: '#ff4a30' }),
  md_kb_optic: () => scopeIcon({ len: 62, tube: 11, obj: 14, mount: 7, ring: true, ringCol: '#ff4a30', lens: '#ff9a7a' }),
  md_kb_tac: () => svg(50, 50, `<rect x="5" y="13" width="30" height="20" rx="4"/><rect x="33" y="10" width="12" height="26" rx="3"/><circle cx="45" cy="23" r="6" fill="#fff4d8"/><circle cx="45" cy="23" r="6" fill="none" stroke="#ff4a30" stroke-width="2"/>`
    + `<rect x="9" y="33" width="20" height="8" rx="2"/><circle cx="31" cy="37" r="2.4" fill="#ff3a2a"/><rect x="8" y="8" width="16" height="5" rx="1.5"/><path d="M12 19 h16 M12 25 h16" stroke="${SHADE}" stroke-width="2"/><rect x="5" y="28" width="30" height="2.4" fill="#ff4a30"/>`),
  md_kb_stock: () => svg(100, 50, `<path d="M20 9 H84 Q90 9 90 15 V30 L62 42 H20 Z"/><rect x="8" y="6" width="13" height="40" rx="4" fill="${SHADE}"/><rect x="8" y="6" width="13" height="40" rx="4" fill="none" stroke="${C}" stroke-width="2"/>`
    + `<rect x="22" y="9" width="4" height="33" fill="#ff4a30"/>${[[44, 20], [51, 16], [51, 24]].map(([x, y]) => `<path d="M${x - 3} ${y} l1.5 -2.6 h3 l1.5 2.6 l-1.5 2.6 h-3 Z" fill="#ff4a30"/>`).join('')}<path d="M64 18 h20" stroke="${SHADE}" stroke-width="2"/>`),
  md_kb_mag: () => svg(100, 50, `<rect x="6" y="13" width="88" height="24" rx="3" fill="rgba(150,48,56,0.5)" stroke="${C}" stroke-width="2.6"/>`
    + Array.from({ length: 17 }, (_, i) => `<path d="M${14 + i * 4.4} 17 v16" stroke="#c2a45c" stroke-width="2.2"/><path d="M${14 + i * 4.4} 17 v4" stroke="#b8743c" stroke-width="2.2"/>`).join('')
    + `<rect x="4" y="11" width="10" height="28" rx="2"/><rect x="86" y="11" width="10" height="28" rx="2"/><rect x="88" y="16" width="6" height="4" fill="#ff4a30"/><rect x="18" y="37" width="64" height="3" fill="#ff4a30"/>`),
};

// ---- melee variants ----
const MELEE_ID = {
  w_oborozuki: () => svg(100, 50, `
    <circle cx="13" cy="25" r="7.5" fill="none" stroke="${C}" stroke-width="4"/>
    <path d="M19 20 H48 V31 H19 Z"/>
    <path d="M10 18 a7 7 0 1 0 6 10 a5.4 5.4 0 1 1 -6 -10 z" fill="#c9b8ff" transform="translate(23 -2) scale(.9)"/>
    <path d="M47 18 Q80 6 96 44 Q76 30 47 30 Z"/>
    <path d="M49 29 Q74 26 94 42" stroke="#c9b8ff" stroke-width="1.8" fill="none"/>
    <path d="M60 17 Q74 15 84 24" stroke="#e8e0ff" stroke-width="1.2" fill="none" opacity=".7"/>
    <circle cx="68" cy="23" r="1.6" fill="#ff2a44"/><circle cx="75" cy="27" r="1.2" fill="#ff2a44"/>`),
  w_tsurara: () => svg(100, 50, `
    <rect x="5" y="20" width="32" height="10" rx="2"/>
    <path d="M10 20 l4 10 M17 20 l4 10 M24 20 l4 10 M31 20 l4 10" stroke="${SHADE}" stroke-width="1.5"/>
    <path d="M37 16 L42 14 V36 L37 34 Z"/>
    <path d="M42 22 L96 24.8 L42 28 Z" fill="#cfeeff" stroke="#8fd0f0" stroke-width="1.2" stroke-linejoin="round" opacity=".92"/>
    <path d="M42 24.2 L90 24.9" stroke="#ffffff" stroke-width="1" opacity=".9"/>
    <path d="M52 22.4 l-3 -5 M64 23 l-2 -6 M76 23.6 l-2 -4 M58 27.4 l-2 5 M70 27 l-2 4" stroke="#8fd0f0" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M47 22 l-2 -3 l4 1 z M60 22.7 l-2 -3 l4 1 z" fill="#e8f8ff"/>`),
};

// ---- loot ----
const LOOT_ID = {
  l_paint: () => svg(150, 150, `
    <rect x="8" y="8" width="134" height="134" rx="5" fill="#b8893c"/>
    <rect x="14" y="14" width="122" height="122" rx="3" fill="#7a5a1c"/>
    <circle cx="14" cy="14" r="6" fill="#e3b858"/><circle cx="136" cy="14" r="6" fill="#e3b858"/><circle cx="14" cy="136" r="6" fill="#e3b858"/><circle cx="136" cy="136" r="6" fill="#e3b858"/>
    <rect x="24" y="24" width="102" height="102" fill="#4a463e"/>
    <path d="M24 24 H126 V70 Q75 56 24 70 Z" fill="#6b665c"/>
    <circle cx="75" cy="56" r="21" fill="none" stroke="#e8d28a" stroke-width="3"/>
    <path d="M52 126 Q54 80 62 70 Q75 60 88 70 Q96 80 98 126 Z" fill="#3d4a6a"/>
    <path d="M63 70 Q75 56 87 70 Q86 78 75 80 Q64 78 63 70 Z" fill="#2a3452"/>
    <circle cx="75" cy="60" r="8.5" fill="#d9c2a0"/>
    <path d="M66 62 Q75 48 84 62 Q82 52 75 50 Q68 52 66 62 Z" fill="#2a3452"/>
    <path d="M70 100 Q75 92 80 100 Q80 112 75 114 Q70 112 70 100 Z" fill="#d9c2a0"/>
    <path d="M30 30 l2 4 M42 40 l2 3 M110 34 l2 4 M118 50 l2 3 M34 100 l2 4 M116 96 l2 3" stroke="#b8b4a8" stroke-width="2" opacity=".6"/>`),
  l_scroll: () => svg(100, 150, `
    <path d="M50 0 L36 14 M50 0 L64 14" stroke="#6b3a1a" stroke-width="2"/>
    <rect x="6" y="12" width="88" height="9" rx="4.5" fill="#6b3a1a"/><circle cx="6" cy="16.5" r="5" fill="#a8742e"/><circle cx="94" cy="16.5" r="5" fill="#a8742e"/>
    <rect x="12" y="21" width="76" height="112" fill="#7a5a3a"/>
    <rect x="17" y="26" width="66" height="102" fill="#e2d4aa"/>
    <rect x="21" y="30" width="58" height="94" fill="#efe5c4"/>
    <path d="M21 100 L36 70 L46 84 L58 56 L79 98 L79 124 L21 124 Z" fill="#59544a"/>
    <path d="M21 108 L40 92 L56 104 L79 90 L79 124 L21 124 Z" fill="#7d786c"/>
    <circle cx="62" cy="42" r="6.5" fill="#b3342a"/>
    <path d="M30 40 q6 -4 12 0 M36 46 q6 -3 10 0" stroke="#59544a" stroke-width="2" fill="none"/>
    <rect x="66" y="108" width="9" height="9" fill="#b3342a"/>
    <rect x="6" y="133" width="88" height="9" rx="4.5" fill="#6b3a1a"/><circle cx="6" cy="137.5" r="5" fill="#a8742e"/><circle cx="94" cy="137.5" r="5" fill="#a8742e"/>`),
  l_statue: () => svg(150, 150, `
    <circle cx="75" cy="52" r="38" fill="#f6dc7a" opacity=".5"/>
    <circle cx="75" cy="52" r="38" fill="none" stroke="#d9b13a" stroke-width="3"/>
    <path d="M22 126 Q38 104 75 108 Q112 104 128 126 Q112 140 75 140 Q38 140 22 126 Z" fill="#b88a22"/>
    <path d="M36 120 l8 -8 l8 8 M52 122 l8 -9 l8 9 M68 123 l7 -10 l7 10 M84 122 l8 -9 l8 9 M100 120 l8 -8 l8 8" stroke="#f6dc7a" stroke-width="3" fill="none"/>
    <path d="M40 108 Q42 78 58 70 H92 Q108 78 110 108 Z" fill="#e5b93a"/>
    <path d="M52 108 Q75 98 98 108 Q75 118 52 108 Z" fill="#c9a23a"/>
    <path d="M58 70 Q75 82 92 70" stroke="#a87c1a" stroke-width="2.4" fill="none"/>
    <path d="M75 76 V100" stroke="#a87c1a" stroke-width="2"/>
    <ellipse cx="75" cy="50" rx="15" ry="18" fill="#f0c84a"/>
    <path d="M62 36 Q75 14 88 36 Q75 30 62 36 Z" fill="#d9a82a"/><circle cx="75" cy="16" r="5" fill="#f0c84a"/>
    <ellipse cx="58" cy="56" rx="4" ry="9" fill="#e5b93a"/><ellipse cx="92" cy="56" rx="4" ry="9" fill="#e5b93a"/>
    <path d="M67 50 q4 -3 8 0 M75 50 q4 -3 8 0 M72 62 q3 3 6 0" stroke="#8a6a1a" stroke-width="1.8" fill="none"/>
    <path d="M70 24 h10" stroke="#fff3b0" stroke-width="2" opacity=".7"/>`),
};

const ID_ICON = { ...ARMOR_ID, ...HELMET_ID, ...BAG_ID, ...RIG_ID, ...MOD_ID, ...MELEE_ID, ...LOOT_ID, ...COLLECT_ICON, ...JACKPOT_ICON, ...BOUNTY_ICON, ...LOCKPICK_ICON };

/** SVG markup string for an item id / instance / def — tagged with data-tip-item="<id>" so any screen shows
 *  the item's details on hover (src/ui/hover-tip.js). */
let REV_ID = null;
export function itemIcon(item) {
  const html = itemIconRaw(item);
  let id = typeof item === 'string' ? item : item?.id && ITEMS[item.id] && !item.type ? item.id : '';
  if (!id && item && typeof item === 'object') {
    if (!REV_ID) { REV_ID = new Map(); for (const [k, v] of Object.entries(ITEMS)) REV_ID.set(v, k); }
    id = REV_ID.get(item) || '';
  }
  return id && ITEMS[id] ? html.replace(/^(\s*<[a-zA-Z]+)/, `$1 data-tip-item="${id}"`) : html;
}
function itemIconRaw(item) {
  const d = typeof item === 'object' && item && !item.type ? def(item) : (typeof item === 'string' ? def(item) : item);
  if (!d) return genericIcon();
  const html = drawnIcon(item, d);
  if (GEAR_TYPES.has(d.type)) return weaponThumbIcon(typeof item === 'object' ? item : null, d, html);   // pictures of the gear models (public/icons, tools/gear/pack.mjs); the drawing where there is none
  if (d.type === 'weapon' || d.type === 'mod' || d.type === 'melee') return html;
  if (!PROP_ID) { PROP_ID = new Map(); for (const [k, v] of Object.entries(ITEMS)) if (hasProp(k)) PROP_ID.set(v, k); }
  return PROP_ID.has(d) ? weaponThumbIcon(null, d, html) : html;      // small things with a model: a picture of it, the drawing until it is ready
}
let PROP_ID = null;
const GEAR_TYPES = new Set(['armor', 'helmet', 'rig', 'backpack']);
function drawnIcon(item, d) {
  if (d.type === 'mod') { const id = Object.keys(MOD_ID).find((k) => ITEMS[k] === d); return weaponThumbIcon(null, d, id ? MOD_ID[id](d) : modIcon(d)); }   // a picture of the real model; the drawing until it is ready
  if (d.type !== 'weapon') {
    const ov = ID_ICON[d.id || Object.keys(ID_ICON).find((k) => ITEMS[k] === d)];
    if (ov) return d.type === 'melee' ? weaponThumbIcon(typeof item === 'object' ? item : null, d, ov(d)) : ov(d);
  }
  switch (d.type) {
    case 'weapon': return weaponThumbIcon(typeof item === 'object' ? item : null, d, weaponIcon(d, typeof item === 'object' ? item?.mods : null));
    case 'melee': return weaponThumbIcon(typeof item === 'object' ? item : null, d, (MELEE[d.model] || MELEE.knife)());
    case 'ammo': return ammoIcon(d);
    case 'armor': return armorIcon(d);
    case 'helmet': return helmetIcon(d);
    case 'backpack': return backpackIcon(d);
    case 'rig': return rigIcon(d);
    case 'mod': return modIcon(d);
    case 'med': {
      const key = Object.keys(MED).find((k) => def(k) === d);
      return key ? MED[key]() : MED.m_band();
    }
    case 'loot': {
      const key = Object.keys(LOOT).find((k) => def(k) === d);
      return key ? LOOT[key]() : genericIcon();
    }
    case 'cash': return cashIcon();
    case 'key': return keyIconSVG(d);
    case 'case': return caseIconSVG(d);
    case 'box': return boxIconSVG(d);
    case 'throwable': return throwIcon(d);
    case 'repairkit': return repairKitIcon(d);
    default: return genericIcon();
  }
}

/** Outline glyphs for empty equipment slots. */
export function slotGlyph(slot) {
  const map = { primary: WEAPON.rifle, secondary: WEAPON.pistol, melee: MELEE.knife, helmet: () => helmetIcon({ id: '' }), armor: () => armorIcon({ armorClass: 2 }), backpack: () => backpackIcon({ w: 2, h: 2 }), rig: () => rigIcon({ w: 2, h: 2, gw: 4, gh: 2 }) };
  return (map[slot] || genericIcon)();
}
