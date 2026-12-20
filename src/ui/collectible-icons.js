// ============================================================
// GREYZONE — inventory icons for the コレクション品 (src/collectibles.js). { id: () => svgString }
// Same style as the LOOT icons in icons.js (svg viewBox = cells × 50).
// ============================================================
const svg = (w, h, body, extra = '') =>
  `<svg class="gz-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" ${extra}>${body}</svg>`;
const grad = (id, a, b, c) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;

export const COLLECT_ICON = {
  // 黄金の鴉像「金烏」 — gold crow on a dark plinth, ruby eye, three legs
  col_crow: () => svg(100, 100, `
    <defs>${grad('ccG', '#fff0a0', '#e0a820', '#8a5c10')}</defs>
    <rect x="18" y="82" width="64" height="10" rx="2" fill="#2c2018"/><rect x="24" y="76" width="52" height="8" rx="2" fill="#4a3624"/>
    <path d="M40 76 v-8 M50 76 v-8 M60 76 v-8" stroke="url(#ccG)" stroke-width="3" stroke-linecap="round"/>
    <path d="M18 58 L8 74 L24 66 L22 76 L34 66 Z" fill="url(#ccG)" stroke="#7a4a08" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M22 54 C24 36 44 28 62 34 C74 38 80 48 76 60 C72 70 56 72 42 68 C30 66 22 62 22 54 Z" fill="url(#ccG)" stroke="#7a4a08" stroke-width="1.5"/>
    <path d="M70 38 C74 26 84 22 88 28 L98 32 L86 36 C84 42 78 44 72 42 Z" fill="url(#ccG)" stroke="#7a4a08" stroke-width="1.4" stroke-linejoin="round"/>
    <circle cx="80" cy="31" r="2.6" fill="#e0182c"/><circle cx="79.2" cy="30.2" r=".9" fill="#fff"/>
    <path d="M28 52 C40 42 56 44 66 54 C54 62 40 62 28 52 Z" fill="#c88c18" opacity=".75"/>
    <path d="M32 54 C42 49 54 50 62 55 M36 58 C44 55 52 55 58 58" fill="none" stroke="#fff0a0" stroke-width="1.4" opacity=".8"/>
    <path d="M30 40 C40 32 52 32 58 35" fill="none" stroke="#fff8c8" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>`),

  // 翡翠の能面「泣女」 — jade noh mask with a teardrop and a gold rim
  col_mask: () => svg(100, 100, `
    <defs>${grad('cmG', '#bff0d8', '#4aa88a', '#1f6a58')}</defs>
    <path d="M50 8 C74 8 84 26 82 50 C80 72 66 92 50 94 C34 92 20 72 18 50 C16 26 26 8 50 8 Z" fill="url(#cmG)" stroke="#d8b040" stroke-width="3"/>
    <path d="M28 36 q10 -8 20 -1 M52 35 q10 -7 20 1" fill="none" stroke="#143a30" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M30 46 q8 5 16 0 q-8 -4 -16 0 Z M54 46 q8 5 16 0 q-8 -4 -16 0 Z" fill="#0c2018"/>
    <path d="M50 50 L46 66 h8 Z" fill="#2e8a70" opacity=".7"/>
    <path d="M38 76 q12 -9 24 0 q-12 -3 -24 0 Z" fill="#8a2a30"/>
    <path d="M36 50 q-1 10 1 16 q3 -6 -1 -16 Z" fill="#cfeeff" opacity=".85"/>
    <circle cx="50" cy="22" r="2.2" fill="#d8b040"/>
    <path d="M26 20 C30 14 38 11 44 10" fill="none" stroke="#e8fff4" stroke-width="2.6" stroke-linecap="round" opacity=".6"/>
    <path d="M24 40 C21 28 26 18 34 14 M76 40 C79 28 74 18 66 14" fill="none" stroke="#143a30" stroke-width="1" opacity=".4"/>`),

  // 真鍮の天球儀 — brass armillary sphere with rings, on a stand
  col_globe: () => svg(100, 100, `
    <defs>${grad('cgG', '#f4dc8a', '#b8923a', '#6a4a14')}<radialGradient id="cgS" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="#5a7aa8"/><stop offset="1" stop-color="#1a2a48"/></radialGradient></defs>
    <path d="M26 92 h48 l-6 -8 h-36 z" fill="#3a2a14"/><path d="M44 84 v-10 h12 v10" fill="url(#cgG)"/>
    <path d="M22 80 C10 66 12 34 30 22" fill="none" stroke="url(#cgG)" stroke-width="4" stroke-linecap="round"/>
    <circle cx="50" cy="46" r="29" fill="url(#cgS)" opacity=".9"/>
    <circle cx="50" cy="46" r="29" fill="none" stroke="url(#cgG)" stroke-width="3.5"/>
    <ellipse cx="50" cy="46" rx="29" ry="9" fill="none" stroke="url(#cgG)" stroke-width="3" transform="rotate(-22 50 46)"/>
    <ellipse cx="50" cy="46" rx="11" ry="29" fill="none" stroke="url(#cgG)" stroke-width="2.4"/>
    <ellipse cx="50" cy="46" rx="29" ry="9" fill="none" stroke="#fff0b0" stroke-width="1" opacity=".6" transform="rotate(-22 50 46)"/>
    <path d="M50 12 V82" stroke="#6a4a14" stroke-width="1.6"/>
    <circle cx="50" cy="46" r="4" fill="#ffe27a" stroke="#8a5c10"/>
    <g fill="#fff"><circle cx="38" cy="34" r="1.3"/><circle cx="60" cy="56" r="1.1"/><circle cx="64" cy="36" r="1"/><circle cx="40" cy="58" r="1"/></g>
    <circle cx="80" cy="30" r="4.5" fill="url(#cgG)" stroke="#6a4a14"/>`),

  // 古刀「灰切」 — katana in sheath-less blade view with hamon, tsuba and wrapped hilt (4x1)
  col_katana: () => svg(200, 50, `
    <defs><linearGradient id="ckB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f6fa"/><stop offset=".5" stop-color="#b8c0ca"/><stop offset="1" stop-color="#e8ecf2"/></linearGradient></defs>
    <path d="M70 21 L190 18 Q198 21 192 26 L70 29 Z" fill="url(#ckB)" stroke="#6a727c" stroke-width="1"/>
    <path d="M72 27 L186 24" stroke="#fff" stroke-width="1.2" opacity=".8"/>
    <path d="M74 25 q8 -3 14 0 t14 0 t14 0 t14 0 t14 0 t14 0 t14 0 t14 0" fill="none" stroke="#7a8490" stroke-width="1" opacity=".8"/>
    <path d="M188 19 L196 21.5 L190 25 Z" fill="#fff" opacity=".7"/>
    <ellipse cx="66" cy="25" rx="5" ry="12.5" fill="#2a2420" stroke="#c9a23a" stroke-width="2"/><ellipse cx="66" cy="25" rx="1.8" ry="6" fill="#4a4036"/>
    <rect x="58" y="21" width="9" height="8" fill="#c9a23a"/>
    <rect x="20" y="21" width="40" height="8" rx="2" fill="#22252c"/>
    <path d="M26 21 l8 8 M36 21 l8 8 M46 21 l8 8 M30 29 l8 -8 M40 29 l8 -8 M50 29 l8 -8" stroke="#8a2a2a" stroke-width="1.6"/>
    <circle cx="40" cy="25" r="2" fill="#c9a23a"/>
    <path d="M20 22 h-5 a3 3 0 0 0 0 6 h5 z" fill="#c9a23a"/><circle cx="12" cy="25" r="3" fill="#8a2a2a"/><path d="M9 25 q-5 3 -7 9" fill="none" stroke="#8a2a2a" stroke-width="1.6"/>`),

  // 旧王朝の宝冠 — jewelled crown with five points and red / blue gems
  col_crown: () => svg(100, 100, `
    <defs>${grad('cwG', '#fff2a0', '#e0b830', '#8a6210')}</defs>
    <path d="M12 74 L8 30 L28 50 L38 22 L50 46 L62 22 L72 50 L92 30 L88 74 Z" fill="url(#cwG)" stroke="#7a5410" stroke-width="2" stroke-linejoin="round"/>
    <rect x="10" y="70" width="80" height="16" rx="3" fill="url(#cwG)" stroke="#7a5410" stroke-width="2"/>
    <rect x="10" y="76" width="80" height="5" fill="#a07818" opacity=".55"/>
    <g fill="#fff0a0"><circle cx="8" cy="29" r="4.5"/><circle cx="38" cy="21" r="4.5"/><circle cx="50" cy="45" r="3.5"/><circle cx="62" cy="21" r="4.5"/><circle cx="92" cy="29" r="4.5"/></g>
    <path d="M50 52 L58 62 L50 72 L42 62 Z" fill="#e8283a" stroke="#6a0c18" stroke-width="1.2"/><path d="M50 54 L54 60 L50 62 Z" fill="#ffb0b8" opacity=".8"/>
    <path d="M24 62 l5 5 -5 5 -5 -5 z" fill="#3a8ae8" stroke="#10306a"/><path d="M76 62 l5 5 -5 5 -5 -5 z" fill="#3a8ae8" stroke="#10306a"/>
    <g fill="#5ad8a0" stroke="#0a4a30" stroke-width=".8"><circle cx="30" cy="78" r="2.6"/><circle cx="40" cy="78" r="2.6"/><circle cx="50" cy="78" r="2.6"/><circle cx="60" cy="78" r="2.6"/><circle cx="70" cy="78" r="2.6"/></g>
    <path d="M14 58 L12 40" stroke="#fff8c8" stroke-width="2.4" stroke-linecap="round" opacity=".6"/>`),

  // 英雄勲章「白鷹」 — white falcon medal with ribbon (1x1)
  col_medal: () => svg(50, 50, `
    <defs>${grad('cdG', '#fff6c0', '#e0b830', '#8a6210')}</defs>
    <path d="M14 2 L25 24 L36 2 Z" fill="#b82a2a"/><path d="M14 2 h8 l3 22 z" fill="#e8e4d4" opacity=".9"/><path d="M28 2 h8 l-11 22 z" fill="#2a4a8a"/>
    <path d="M25 18 l5 3 6 -1 -2 6 4 5 -6 1 -3 6 -4 -4 -4 4 -3 -6 -6 -1 4 -5 -2 -6 6 1 z" fill="url(#cdG)" stroke="#7a5410" stroke-width="1"/>
    <circle cx="25" cy="33" r="9.5" fill="#f4f2ea" stroke="#8a6210" stroke-width="1.6"/>
    <path d="M25 40 C22 36 17 35 15 32 C19 32 22 31 25 28 C28 31 31 32 35 32 C33 35 28 36 25 40 Z" fill="#fff" stroke="#6a727c" stroke-width="1"/>
    <path d="M25 28 l-1.6 -3 3.2 0 z" fill="#e0b830"/><circle cx="25" cy="31" r=".9" fill="#222"/>`),

  // 青磁の壺「雨過天青」 — celadon vase, 2x3
  col_vase: () => svg(100, 150, `
    <defs><linearGradient id="cvG" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5c9a88"/><stop offset=".35" stop-color="#bfe6d6"/><stop offset=".7" stop-color="#86c0aa"/><stop offset="1" stop-color="#46806e"/></linearGradient></defs>
    <ellipse cx="50" cy="140" rx="24" ry="5" fill="rgba(0,0,0,.35)"/>
    <path d="M38 12 h24 l-2 6 C60 32 82 44 84 80 C86 112 70 136 62 140 H38 C30 136 14 112 16 80 C18 44 40 32 40 18 Z" fill="url(#cvG)" stroke="#2e5a4c" stroke-width="1.6"/>
    <ellipse cx="50" cy="12" rx="12" ry="4" fill="#d6f2e6" stroke="#2e5a4c" stroke-width="1.4"/><ellipse cx="50" cy="12" rx="8" ry="2.4" fill="#2e5a4c"/>
    <path d="M40 18 q10 4 20 0" fill="none" stroke="#2e5a4c" stroke-width="1.4" opacity=".7"/>
    <path d="M20 84 q30 12 60 0 M22 98 q28 10 56 0" fill="none" stroke="#2e5a4c" stroke-width="1.2" opacity=".5"/>
    <path d="M30 70 l7 6 4 -9 M60 100 l5 -8 5 6 M42 118 l6 4" fill="none" stroke="#2e5a4c" stroke-width=".9" opacity=".45"/>
    <path d="M28 58 C24 72 24 96 32 120" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".5"/>
    <rect x="36" y="138" width="28" height="4" rx="1" fill="#5a4a38"/>`),

  // 宝石箱オルゴール「夜想」 — music-box jewel case, open lid, gems and a key
  col_musicbox: () => svg(100, 100, `
    <defs>${grad('cbG', '#a85a82', '#7a3a5a', '#3e1a30')}${grad('cbH', '#fff0a0', '#e0b830', '#8a6210')}</defs>
    <path d="M18 34 L28 12 H72 L82 34 Z" fill="#4a1e38" stroke="#e0b830" stroke-width="2"/>
    <path d="M30 28 L36 17 H64 L70 28 Z" fill="#1c3a6a"/><g fill="#fff"><circle cx="42" cy="22" r="1"/><circle cx="55" cy="20" r="1.2"/><circle cx="62" cy="25" r=".9"/><circle cx="48" cy="26" r=".8"/></g>
    <path d="M60 17 a6 6 0 1 0 6 6 a4.5 4.5 0 1 1 -6 -6 Z" fill="#fff0a0"/>
    <rect x="12" y="34" width="76" height="44" rx="4" fill="url(#cbG)" stroke="#e0b830" stroke-width="2.4"/>
    <rect x="18" y="40" width="64" height="32" rx="2" fill="#2a1020"/>
    <rect x="22" y="44" width="56" height="6" fill="#d8c8a0"/><path d="M26 47 h4 M34 47 h2 M42 47 h6 M54 47 h3 M64 47 h8" stroke="#6a4a20" stroke-width="2"/>
    <g stroke="#e0b830" stroke-width="1.2"><circle cx="30" cy="62" r="5" fill="#e8283a"/><circle cx="46" cy="62" r="5" fill="#3a8ae8"/><circle cx="62" cy="62" r="5" fill="#5ad8a0"/><circle cx="73" cy="62" r="3.4" fill="#fff"/></g>
    <rect x="12" y="78" width="76" height="9" rx="2" fill="#3e1a30" stroke="#e0b830" stroke-width="2"/>
    <rect x="16" y="86" width="9" height="6" fill="#e0b830"/><rect x="75" y="86" width="9" height="6" fill="#e0b830"/>
    <path d="M88 52 h8 a4 4 0 1 1 0 8 h-8" fill="none" stroke="url(#cbH)" stroke-width="3"/><circle cx="96" cy="56" r="2" fill="#e0b830"/>
    <path d="M18 38 L82 38" stroke="#fff" stroke-width="1.2" opacity=".35"/>`),
};
