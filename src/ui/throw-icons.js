// SVG icons for throwables (frag / smoke / flash / throwing knife). Same conventions as icons.js:
// shapes inherit the tile tint (currentColor), SHADE darkens details.
const svg = (w, h, body) =>
  `<svg class="gz-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const SHADE = 'rgba(0,0,0,0.38)';
const METAL = '#9a9c98';

const ICONS = {
  frag: () => svg(50, 50, `
    <ellipse cx="24" cy="30" rx="13" ry="15"/>
    <path d="M12 26 h24 M12 34 h24 M18 17 v26 M30 17 v26" stroke="${SHADE}" stroke-width="1.6" fill="none"/>
    <rect x="19" y="10" width="10" height="7" rx="1.5" fill="${METAL}"/>
    <path d="M29 12 L37 15 L36 30" stroke="${METAL}" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="16" cy="9" r="4.5" fill="none" stroke="${METAL}" stroke-width="2"/>`),
  smoke: () => svg(50, 50, `
    <rect x="15" y="14" width="20" height="31" rx="3"/>
    <rect x="15" y="22" width="20" height="5" fill="${SHADE}"/>
    <rect x="18" y="8" width="14" height="7" rx="1.5" fill="${METAL}"/>
    <path d="M32 10 L38 13 L37 26" stroke="${METAL}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <path d="M19 34 h12 M19 38 h12" stroke="rgba(255,255,255,0.35)" stroke-width="1.4"/>`),
  flash: () => svg(50, 50, `
    <rect x="16" y="13" width="18" height="32" rx="2.5"/>
    ${[18, 25, 32, 39].map((y) => `<circle cx="21" cy="${y}" r="1.8" fill="${SHADE}"/><circle cx="29" cy="${y}" r="1.8" fill="${SHADE}"/>`).join('')}
    <rect x="18" y="7" width="14" height="7" rx="1.5" fill="${METAL}"/>
    <path d="M32 9 L38 12 L37 25" stroke="${METAL}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`),
  knife: () => svg(50, 50, `
    <g transform="rotate(-45 25 25)">
      <path d="M25 3 L29 12 L29 30 L21 30 L21 12 Z" fill="#c9ccd0"/>
      <path d="M25 3 L25 30" stroke="rgba(0,0,0,0.2)" stroke-width="1"/>
      <rect x="18" y="30" width="14" height="3" rx="1"/>
      <rect x="21.5" y="33" width="7" height="13" rx="2"/>
      <circle cx="25" cy="42" r="1.6" fill="${SHADE}"/>
    </g>`),
};

export function throwIcon(d) { return (ICONS[d.kind] || ICONS.frag)(); }
