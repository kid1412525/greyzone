// ============================================================
// GREYZONE — weapon skins (cosmetic paint jobs). All patterns are generated
// procedurally here; buying a skin unlocks it for every weapon.
// ============================================================
import * as THREE from 'three';
import { mulberry32 } from './noise.js';
import { finish } from './blade-finish.js';
import { paintedGun } from './gun-look.js';

export const SKINS = {
  berserker: { name: '狂戦士', en: 'BERSERKER', price: 1500000, pattern: 'engrave', base: '#1b1b1e', accent: '#b01818', icon: '#b8423a', rough: 0.5, metal: 0.65, glow: 0.9,
    desc: '黒く焼き入れした鉄に、深紅の刻印が脈打つ。戦場で恐れられた者の証。' },
  raven: { name: '夜鴉', en: 'NIGHT RAVEN', price: 600000, pattern: 'feather', base: '#121418', accent: '#2c3a52', icon: '#5a6a88', rough: 0.35, metal: 0.55,
    desc: '艶のある漆黒に、羽根のような青い光沢が走る。' },
  desert: { name: '砂漠迷彩', en: 'DESERT', price: 250000, pattern: 'camo', colors: ['#b49a6c', '#8d7650', '#6b5a3e', '#c9b48a'], icon: '#c2a878', rough: 0.85, metal: 0.05,
    desc: '乾いた荒野に溶け込む砂色の迷彩。' },
  woodland: { name: '森林迷彩', en: 'WOODLAND', price: 250000, pattern: 'camo', colors: ['#4b5a34', '#2f3a22', '#6b5a3a', '#1e221a'], icon: '#7d9258', rough: 0.85, metal: 0.05,
    desc: '森林地帯向けの4色迷彩。' },
  urban: { name: '都市デジタル', en: 'URBAN DIGITAL', price: 320000, pattern: 'digital', colors: ['#5c6066', '#3c4046', '#7c8086', '#25282c'], icon: '#9aa0a8', rough: 0.75, metal: 0.1,
    desc: 'コンクリートの街に合わせたピクセル迷彩。' },
  glacier: { name: '氷河', en: 'GLACIER', price: 400000, pattern: 'digital', colors: ['#d8e2ea', '#9fb4c4', '#6e8798', '#eef3f6'], icon: '#cfe0ea', rough: 0.6, metal: 0.1,
    desc: '雪原用の白青デジタル迷彩。' },
  tiger: { name: '虎縞', en: 'TIGER', price: 450000, pattern: 'tiger', base: '#c07a2a', accent: '#161210', icon: '#e09a48', rough: 0.6, metal: 0.15,
    desc: '獰猛な縞模様。目立つが士気は上がる。' },
  rust: { name: '錆鉄', en: 'RUSTED', price: 300000, pattern: 'rust', base: '#3a3634', accent: '#8a4a22', icon: '#a8683e', rough: 0.95, metal: 0.4,
    desc: '長い年月を生き延びた銃のような、赤錆の浮いた鉄肌。' },
  crimson: { name: '血紅', en: 'CRIMSON', price: 550000, pattern: 'panel', base: '#7a1416', accent: '#140c0c', icon: '#c43a3a', rough: 0.4, metal: 0.3,
    desc: '深い紅に黒いパネルライン。' },
  gilded: { name: '金箔', en: 'GILDED', price: 2500000, pattern: 'filigree', base: '#b8923a', accent: '#2a2016', icon: '#e2c060', rough: 0.25, metal: 0.95,
    desc: '全面金張りに黒の唐草彫り。資金の使い道に困った者へ。' },
  // 討伐工房 (src/boss-forge.js): made from boss materials only
  r_rasetsu: { name: '羅刹', en: 'RAKSHASA', price: 0, ach: true, forge: true, unlock: '討伐工房で製作', pattern: 'kintsugi', base: '#160d0c', accent: '#c4281e', icon: '#d0453a', rough: 0.34, metal: 0.8,
    desc: '黒漆の地に、血の色の継ぎ目が走る。討ち取った首領の遺品から写した塗り。【討伐工房】' },
  r_hakko: { name: '白虹', en: 'WHITE HALO', price: 0, ach: true, forge: true, unlock: '討伐工房で製作', pattern: 'kintsugi', base: '#d3d9de', accent: '#b98f3c', icon: '#e6e2d2', rough: 0.36, metal: 0.45,
    desc: '白磁のような地に金の継ぎ目。日を貫く白い虹になぞらえた塗り。【討伐工房】' },
  r_yoiyami: { name: '宵闇', en: 'DEEP DUSK', price: 0, ach: true, forge: true, unlock: '討伐工房で製作', pattern: 'damascus', base: '#2c2836', accent: '#0d0b12', icon: '#8a7fb0', rough: 0.24, metal: 0.88,
    desc: '日の落ちた空の縁のように、角度でだけ光る黒紫の積層鋼。【討伐工房】' },
  r_shuryo: { name: '首領狩り', en: 'BOSS HUNTER', price: 0, ach: true, forge: true, unlock: '討伐工房で製作', pattern: 'filigree', base: '#3a1512', accent: '#c9a04a', icon: '#c9803a', rough: 0.3, metal: 0.85,
    desc: '深紅の鉄に金の唐草。三人の首領を続けて討った者だけが名乗れる。【討伐工房】' },
  // MASTER CUSTOM の初回完成の塗装（その銃だけ・非売。見た目だけで性能は変わらない: src/master-record.js）
  mc_m7: { name: '六根・極', en: 'MASTER M7', price: 0, ach: true, forge: true, master: 'w_m7', unlock: 'MASTER CUSTOM の初回完成', pattern: 'kintsugi', base: '#1c0d0e', accent: '#f0c25a', icon: '#e8b448', rough: 0.28, metal: 0.86,
    desc: 'MASTER CUSTOM を完成させた者だけの赤金の仕上げ。' },
  mc_mrad: { name: '天網・極', en: 'MASTER MRAD', price: 0, ach: true, forge: true, master: 'w_mrad', unlock: 'MASTER CUSTOM の初回完成', pattern: 'filigree', base: '#10141f', accent: '#e6c878', icon: '#d8c080', rough: 0.28, metal: 0.86,
    desc: 'MASTER CUSTOM を完成させた者だけの赤金の仕上げ。' },
  mc_kb: { name: '女王・極', en: 'MASTER KB', price: 0, ach: true, forge: true, master: 'w_kb', unlock: 'MASTER CUSTOM の初回完成', pattern: 'kintsugi', base: '#3a0a10', accent: '#ffc23c', icon: '#e89a30', rough: 0.28, metal: 0.86,
    desc: 'MASTER CUSTOM を完成させた者だけの赤金の仕上げ。' },
  mc_rasetsu: { name: '修羅・極', en: 'MASTER RASETSU', price: 0, ach: true, forge: true, master: 'w_rasetsu', unlock: 'MASTER CUSTOM の初回完成', pattern: 'ember', base: '#160605', accent: '#ff5a2a', icon: '#e04a28', rough: 0.28, metal: 0.86, glow: 1.0, glowColor: '#ff5a2a',
    desc: 'MASTER CUSTOM を完成させた者だけの赤金の仕上げ。' },
  mc_hakko: { name: '貫日・極', en: 'MASTER HAKKO', price: 0, ach: true, forge: true, master: 'w_hakko', unlock: 'MASTER CUSTOM の初回完成', pattern: 'filigree', base: '#c9c4b8', accent: '#b8862c', icon: '#e8dcb8', rough: 0.28, metal: 0.86,
    desc: 'MASTER CUSTOM を完成させた者だけの赤金の仕上げ。' },
  mc_yoiyami: { name: '丑三・極', en: 'MASTER YOIYAMI', price: 0, ach: true, forge: true, master: 'w_yoiyami', unlock: 'MASTER CUSTOM の初回完成', pattern: 'damascus', base: '#2a1230', accent: '#a8742c', icon: '#a070b0', rough: 0.28, metal: 0.86,
    desc: 'MASTER CUSTOM を完成させた者だけの赤金の仕上げ。' },
  // 武器専用の装い（その銃だけ。拠点の「名品」で購入: src/cosme-shop.js。shop = 値段）
  sk_vk5: { name: '潮騒', en: 'SURF', price: 0, ach: true, forge: true, only: 'w_vk5', shop: 1000000, unlock: '拠点の「名品」で購入', pattern: 'frost', base: '#16333c', accent: '#9fd0d4', icon: '#5aa0a8', rough: 0.4, metal: 0.55,
    desc: '深い青緑の地に、波頭のような白い筋。' },
  sk_s12: { name: '枯野', en: 'WITHERED FIELD', price: 0, ach: true, forge: true, only: 'w_s12', shop: 1500000, unlock: '拠点の「名品」で購入', pattern: 'feather', base: '#4a3a22', accent: '#c7a458', icon: '#b09050', rough: 0.6, metal: 0.4,
    desc: '冬の草原を思わせる、乾いた金茶の流れ。' },
  sk_kr556: { name: '灰狼', en: 'ASH WOLF', price: 0, ach: true, forge: true, only: 'w_kr556', shop: 2500000, unlock: '拠点の「名品」で購入', pattern: 'tiger', base: '#6f7378', accent: '#17181b', icon: '#a0a6ae', rough: 0.45, metal: 0.6,
    desc: '灰色の毛並みを写した流れる縞。' },
  sk_mr762: { name: '夜霜', en: 'NIGHT FROST', price: 0, ach: true, forge: true, only: 'w_mr762', shop: 3500000, unlock: '拠点の「名品」で購入', pattern: 'frost', base: '#111625', accent: '#c4d4ee', icon: '#8090c0', rough: 0.28, metal: 0.8,
    desc: '濃紺の鋼に霜の結晶が広がる。' },
  sk_br762: { name: '玄武', en: 'BLACK TORTOISE', price: 0, ach: true, forge: true, only: 'w_br762', shop: 4000000, unlock: '拠点の「名品」で購入', pattern: 'hexgrid', base: '#14241c', accent: '#5fae84', icon: '#4c9070', rough: 0.35, metal: 0.75,
    desc: '黒緑の甲羅のような六角の刻み。' },
  sk_kb: { name: '琥珀蜂', en: 'AMBER', price: 0, ach: true, forge: true, only: 'w_kb', shop: 5000000, unlock: '拠点の「名品」で購入', pattern: 'hexgrid', base: '#2a1606', accent: '#ffb028', icon: '#e09a20', rough: 0.25, metal: 0.85,
    desc: '蜂の巣の琥珀色を焼き付けた「紅蜂」専用の装い。' },
  sk_mrad: { name: '星図', en: 'STAR CHART', price: 0, ach: true, forge: true, only: 'w_mrad', shop: 6500000, unlock: '拠点の「名品」で購入', pattern: 'filigree', base: '#0c1230', accent: '#d8d0a8', icon: '#7888c8', rough: 0.22, metal: 0.9,
    desc: '夜空の色に星をつなぐ銀線を彫った「天穹」専用の装い。' },
  sk_m7: { name: '白檀', en: 'SANDALWOOD', price: 0, ach: true, forge: true, only: 'w_m7', shop: 8000000, unlock: '拠点の「名品」で購入', pattern: 'kintsugi', base: '#d8c8a8', accent: '#a8761e', icon: '#e0cc98', rough: 0.3, metal: 0.65,
    desc: '象牙色の地に金継ぎを走らせた M7 専用の装い。' },
  // weapon mastery rewards (src/mastery.js MASTERY_SKINS) and season wipe rewards (src/seasons.js) — not for sale (ach: true)
  m_ironsight: { name: '照星', en: 'IRONSIGHT', price: 0, ach: true, unlock: '熟練度報酬（いずれかの武器で Lv.5）', pattern: 'panel', base: '#2c3330', accent: '#c48a2c', icon: '#8a9a8c', rough: 0.55, metal: 0.55,
    desc: 'ガンメタルの地に真鍮色のパネルライン。一挺を手に馴染ませた者の証。熟練度報酬。' },
  m_ghostline: { name: '幽線', en: 'GHOSTLINE', price: 0, ach: true, unlock: '熟練度報酬（いずれかの武器で Lv.8）', pattern: 'neon', base: '#0b0d10', accent: '#9fb8c8', accent2: '#d9a441', icon: '#7f98a8', rough: 0.4, metal: 0.55, glow: 0.8, glowColor: '#cfe6ff',
    desc: '黒い地を淡い光の回路線が走る。狙いが体に染みついた者だけが持つ。熟練度報酬。' },
  m_crown: { name: '極冠', en: 'APEX CROWN', price: 0, ach: true, unlock: '熟練度報酬（いずれかの武器で Lv.10）', pattern: 'kintsugi', base: '#141210', accent: '#e8c060', icon: '#d4ac48', rough: 0.3, metal: 0.85,
    desc: '焼き入れた黒鉄に金継ぎの脈。一つの銃を極めた者への冠。熟練度報酬。' },
  m_arsenal: { name: '万器', en: 'ARSENAL', price: 0, ach: true, unlock: '熟練度報酬（3 種類の武器で Lv.10）', pattern: 'hexgrid', base: '#24262a', accent: '#e05a3a', icon: '#c0604a', rough: 0.45, metal: 0.75,
    desc: '暗鋼に赤熱の六角格子。あらゆる銃を手足のように扱う者の紋。熟練度報酬。' },
  s_ashfall: { name: '降灰', en: 'ASHFALL', price: 0, ach: true, unlock: 'シーズン報酬（ワイプを選択）', pattern: 'ember', base: '#1a1817', accent: '#ff6a2a', icon: '#a85a3a', rough: 0.75, metal: 0.4, glow: 1.1, glowColor: '#ff7a30',
    desc: '灰を被った鉄肌の亀裂に残り火が灯る。シーズンをやり直した者への記念品。' },
  s_tideline: { name: '潮痕', en: 'TIDELINE', price: 0, ach: true, unlock: 'シーズン報酬（ワイプを選択）', pattern: 'frost', base: '#1f4150', accent: '#bfe8f0', icon: '#5a98aa', rough: 0.4, metal: 0.55, glow: 0.3, glowColor: '#8fe0ff',
    desc: '深い青に塩の結晶が白く浮く。シーズンをやり直した者への記念品。' },
  s_verdigris: { name: '緑青', en: 'VERDIGRIS', price: 0, ach: true, unlock: 'シーズン報酬（ワイプを選択）', pattern: 'rust', base: '#3c5a4e', accent: '#7ac0a0', icon: '#5aa088', rough: 0.85, metal: 0.45,
    desc: '銅が長い年月で纏う青緑の錆。シーズンをやり直した者への記念品。' },
  // 資金で買う限定塗装（拠点の「名品」、src/prestige.js）
  lim_obsidian: { name: '黒曜', en: 'OBSIDIAN', price: 0, ach: true, unlock: '拠点の「名品」で購入', pattern: 'damascus', base: '#0a0a0c', accent: '#26262c', icon: '#3a3a44', rough: 0.15, metal: 0.9,
    desc: '磨き上げた黒曜石のような鏡面。限定品。' },
  lim_platinum: { name: '白金', en: 'PLATINUM', price: 0, ach: true, unlock: '拠点の「名品」で購入', pattern: 'filigree', base: '#cfd3d8', accent: '#5a6068', icon: '#e4e8ee', rough: 0.18, metal: 0.98,
    desc: '白金の地に銀の唐草彫り。限定品。' },
  lim_dawn: { name: '黎明', en: 'DAYBREAK', price: 0, ach: true, unlock: '拠点の「名品」で購入', pattern: 'kintsugi', base: '#2a1420', accent: '#ffb050', icon: '#f09850', rough: 0.28, metal: 0.85, glow: 0.8,
    desc: '夜明けの色の地に、光の脈が走る。限定品。' },
  s_nightglass: { name: '夜硝子', en: 'NIGHTGLASS', price: 0, ach: true, unlock: 'シーズン報酬（ワイプを選択）', pattern: 'damascus', base: '#2a2440', accent: '#120f1e', icon: '#6a5aa0', rough: 0.25, metal: 0.8,
    desc: '紫紺の積層模様が硝子のように光る。シーズンをやり直した者への記念品。' },
};

// Melee-only finishes (blades / fittings). Unlocks share profile.skins with gun skins.
export const MELEE_SKINS = {
  damascus: { name: 'ダマスカス', en: 'DAMASCUS', price: 800000, pattern: 'damascus', base: '#6a7078', accent: '#2e3238', icon: '#9aa2ac', rough: 0.28, metal: 0.9, melee: true,
    desc: '幾重にも折り返し鍛えた鋼。刃の上に水面のような積層紋が浮かぶ。' },
  kurokin: { name: '黒金', en: 'BLACK GOLD', price: 1800000, pattern: 'kintsugi', base: '#0c0c0e', accent: '#d4a84c', icon: '#c99b3e', rough: 0.3, metal: 0.85, melee: true,
    desc: '漆黒の焼き入れ地に、金継ぎのような金の脈が走る。' },
  bloodrust: { name: '血錆', en: 'BLOOD RUST', price: 450000, pattern: 'bloodrust', base: '#3b302c', accent: '#6e0d0d', icon: '#8a2a20', rough: 0.9, metal: 0.45, melee: true,
    desc: '拭われることのなかった刃。赤錆と乾いた血が層をなしている。' },
  frost: { name: '氷結', en: 'FROSTBITE', price: 700000, pattern: 'frost', base: '#6f97ab', accent: '#e2f4fc', icon: '#bfe6f6', rough: 0.34, metal: 0.6, glow: 0.4, glowColor: '#7fdcff', melee: true,
    desc: '刃の芯まで凍りついたかのような青白い霜。結晶の筋が淡く光る。' },
  neon: { name: 'ネオン', en: 'NEON', price: 950000, pattern: 'neon', base: '#0b0b14', accent: '#ff2bd6', accent2: '#20e0ff', icon: '#e040d0', rough: 0.35, metal: 0.6, glow: 1.6, glowColor: '#ffffff', melee: true,
    desc: '黒い刃に走る蛍光の回路線。暗がりでも自己主張をやめない。' },
  // achievement rewards (src/achievements.js) — not for sale (ach: true)
  a_ember: { name: '熾火', en: 'EMBER', price: 0, ach: true, pattern: 'ember', base: '#151110', accent: '#ff7a1a', icon: '#e0622a', rough: 0.7, metal: 0.5, glow: 1.4, glowColor: '#ff8a30', melee: true,
    desc: '炭化した刃の亀裂の奥で、消えない残り火が脈打つ。実績「刃の使い手」の報酬。' },
  a_hex: { name: '灰域', en: 'GREYZONE', price: 0, ach: true, pattern: 'hexgrid', base: '#3a3d3c', accent: '#d9a441', icon: '#b89048', rough: 0.45, metal: 0.75, melee: true,
    desc: '灰色の鋼に琥珀の六角格子。灰域で生き抜いた者の紋章。実績「刃の亡霊」の報酬。' },
  a_veteran: { name: '古鋼', en: 'OLD STEEL', price: 0, ach: true, pattern: 'damascus', base: '#6b5640', accent: '#2e2418', icon: '#a07c52', rough: 0.4, metal: 0.85, melee: true,
    desc: '使い込まれて青銅色に焼けた積層鋼。幾度も生還した者の刃。実績「連続生還」の報酬。' },
  a_aurora: { name: '極光', en: 'AURORA', price: 0, ach: true, pattern: 'neon', base: '#061210', accent: '#3dffa8', accent2: '#6fb4ff', icon: '#3fd8a0', rough: 0.35, metal: 0.6, glow: 1.3, glowColor: '#ffffff', melee: true,
    desc: '黒い刃を極光色の回路線が走る。全てを成し遂げた者だけが持つ。実績「灰域の覇者」の報酬。' },
};
/** Look up a skin in either table. */
export const skinDef = (id) => (id && (SKINS[id] || MELEE_SKINS[id])) || null;

const TEX = {};
function canvasTex(id) {
  if (TEX[id]) return TEX[id];
  const S = skinDef(id), N = 256;
  const c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d');
  const R = mulberry32([...id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) >>> 0);
  // glow layer (emissive) for skins with glowing accents
  const e = document.createElement('canvas'); e.width = e.height = N;
  const ge = e.getContext('2d'); ge.fillStyle = '#000'; ge.fillRect(0, 0, N, N);
  let hasGlow = false;
  const grain = (a = 0.08) => { for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},${R() * a})`; g.fillRect(R() * N, R() * N, 1 + R() * 2, 1 + R() * 2); } };
  // tileable blob: draw at wrapped offsets
  const wrap = (fn) => { for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) fn(ox, oy); };

  switch (S.pattern) {
    case 'engrave': {
      g.fillStyle = S.base; g.fillRect(0, 0, N, N); grain(0.12);
      // worn edges / scratches
      for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(150,150,155,${0.05 + R() * 0.12})`; g.lineWidth = 1; g.beginPath(); const x = R() * N, y = R() * N; g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 40, y + (R() - 0.5) * 12); g.stroke(); }
      // jagged crimson runes / cracks
      const drawCrack = (ctx, color, w) => {
        ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineJoin = 'miter'; ctx.lineCap = 'square';
        const r2 = mulberry32(1234);
        for (let k = 0; k < 9; k++) {
          let x = r2() * N, y = r2() * N;
          ctx.beginPath(); ctx.moveTo(x, y);
          const segs = 4 + Math.floor(r2() * 5);
          for (let s = 0; s < segs; s++) { x += (r2() - 0.3) * 34; y += (r2() - 0.5) * 30; ctx.lineTo(x, y); }
          ctx.stroke();
        }
        // brand-like marks
        for (let k = 0; k < 4; k++) {
          const x = 30 + r2() * (N - 60), y = 30 + r2() * (N - 60), s = 8 + r2() * 8;
          ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x, y + s); ctx.moveTo(x - s * 0.6, y - s * 0.4); ctx.lineTo(x + s * 0.6, y + s * 0.4); ctx.moveTo(x + s * 0.6, y - s * 0.4); ctx.lineTo(x - s * 0.6, y + s * 0.4); ctx.stroke();
        }
      };
      drawCrack(g, '#3a0606', 5); drawCrack(g, S.accent, 2.2);
      drawCrack(ge, '#ff2a1a', 2.2); hasGlow = true;
      break;
    }
    case 'feather': {
      g.fillStyle = S.base; g.fillRect(0, 0, N, N);
      for (let i = 0; i < 90; i++) {
        const x = R() * N, y = R() * N, l = 20 + R() * 50;
        const gr = g.createLinearGradient(x, y, x + l, y - l * 0.5);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, S.accent + 'aa'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.strokeStyle = gr; g.lineWidth = 1 + R() * 2.5;
        wrap((ox, oy) => { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + l * 0.5, y + oy - l * 0.1, x + ox + l, y + oy - l * 0.5); g.stroke(); });
      }
      grain(0.05);
      break;
    }
    case 'camo': {
      const C = S.colors;
      g.fillStyle = C[0]; g.fillRect(0, 0, N, N);
      for (let layer = 1; layer < C.length; layer++) {
        g.fillStyle = C[layer];
        for (let i = 0; i < 9; i++) {
          const x = R() * N, y = R() * N, r = 14 + R() * 26;
          wrap((ox, oy) => {
            g.beginPath();
            for (let a = 0; a <= 12; a++) { const t = (a / 12) * Math.PI * 2, rr = r * (0.6 + 0.5 * Math.sin(t * 3 + i)); const px = x + ox + Math.cos(t) * rr * 1.4, py = y + oy + Math.sin(t) * rr * 0.8; a ? g.lineTo(px, py) : g.moveTo(px, py); }
            g.closePath(); g.fill();
          });
        }
      }
      grain(0.06);
      break;
    }
    case 'digital': {
      const C = S.colors, P = 8;
      for (let y = 0; y < N; y += P) for (let x = 0; x < N; x += P) {
        const n = Math.sin(x * 0.045 + Math.sin(y * 0.03) * 2) + Math.cos(y * 0.05 + x * 0.01) + (R() - 0.5) * 0.9;
        g.fillStyle = C[n < -0.8 ? 3 : n < 0 ? 1 : n < 0.8 ? 0 : 2]; g.fillRect(x, y, P, P);
      }
      grain(0.04);
      break;
    }
    case 'tiger': {
      g.fillStyle = S.base; g.fillRect(0, 0, N, N);
      g.fillStyle = S.accent;
      for (let i = 0; i < 11; i++) {
        const y = (i / 11) * N + R() * 10, w = 6 + R() * 9;
        g.beginPath(); g.moveTo(0, y);
        for (let x = 0; x <= N; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + i) * 10 - w * (0.5 + 0.5 * Math.sin(x * 0.11 + i * 2)));
        for (let x = N; x >= 0; x -= 16) g.lineTo(x, y + Math.sin(x * 0.05 + i) * 10 + w * 0.4);
        g.closePath(); g.fill();
      }
      grain(0.07);
      break;
    }
    case 'rust': {
      g.fillStyle = S.base; g.fillRect(0, 0, N, N);
      for (let i = 0; i < 220; i++) {
        const x = R() * N, y = R() * N, r = 2 + R() * 14;
        g.fillStyle = R() < 0.6 ? `rgba(138,74,34,${0.15 + R() * 0.4})` : `rgba(90,44,20,${0.2 + R() * 0.4})`;
        wrap((ox, oy) => { g.beginPath(); g.ellipse(x + ox, y + oy, r, r * (0.5 + R()), R() * 3, 0, Math.PI * 2); g.fill(); });
      }
      grain(0.15);
      break;
    }
    case 'panel': {
      g.fillStyle = S.base; g.fillRect(0, 0, N, N); grain(0.06);
      g.strokeStyle = S.accent; g.lineWidth = 3;
      for (let i = 0; i < 6; i++) { const x = R() * N, y = R() * N, w = 30 + R() * 80, h = 20 + R() * 50; g.strokeRect(x, y, w, h); }
      g.lineWidth = 1.5; for (let i = 0; i <= N; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, N); g.stroke(); }
      break;
    }
    case 'filigree': {
      const gr = g.createLinearGradient(0, 0, N, N);
      gr.addColorStop(0, '#d8b45a'); gr.addColorStop(0.5, S.base); gr.addColorStop(1, '#e2c26a');
      g.fillStyle = gr; g.fillRect(0, 0, N, N);
      g.strokeStyle = S.accent; g.lineWidth = 2;
      for (let i = 0; i < 16; i++) {
        const x = R() * N, y = R() * N, r = 10 + R() * 18;
        wrap((ox, oy) => {
          g.beginPath(); g.arc(x + ox, y + oy, r, R() * 6, R() * 6 + 4); g.stroke();
          g.beginPath(); g.arc(x + ox + r * 0.6, y + oy, r * 0.45, 0, Math.PI * 1.6); g.stroke();
        });
      }
      grain(0.05);
      break;
    }
    case 'damascus': {
      // folded-steel layers: tileable wavy bands, alternating bright / dark
      g.fillStyle = S.base; g.fillRect(0, 0, N, N);
      const TAU = Math.PI * 2, ph = [R() * TAU, R() * TAU, R() * TAU];
      for (let y = -12; y < N + 12; y += 2.6) {
        const k = Math.floor(y / 2.6);
        g.strokeStyle = k % 3 === 0 ? 'rgba(198,204,212,.42)' : k % 3 === 1 ? 'rgba(40,44,50,.45)' : 'rgba(120,126,134,.35)';
        g.lineWidth = 1.3 + (k % 2);
        g.beginPath();
        for (let x = 0; x <= N; x += 4) {
          const t = (x / N) * TAU;
          const yy = y + Math.sin(t * 2 + ph[0] + y * 0.03) * 9 + Math.sin(t * 5 + ph[1]) * 3.5 + Math.sin(t * 1 + ph[2] + y * 0.05) * 6;
          x ? g.lineTo(x, yy) : g.moveTo(x, yy);
        }
        g.stroke();
      }
      grain(0.05);
      break;
    }
    case 'kintsugi': {
      g.fillStyle = S.base; g.fillRect(0, 0, N, N); grain(0.08);
      const vein = (ctx, color, w) => {
        ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        const r2 = mulberry32(777);
        for (let k = 0; k < 7; k++) {
          let x = r2() * N, y = r2() * N, a = r2() * Math.PI * 2;
          const segs = 10 + Math.floor(r2() * 10);
          wrap((ox, oy) => {
            const r3 = mulberry32(k * 97 + 5); let px = x, py = y, pa = a;
            ctx.beginPath(); ctx.moveTo(px + ox, py + oy);
            for (let s2 = 0; s2 < segs; s2++) { pa += (r3() - 0.5) * 1.1; px += Math.cos(pa) * 12; py += Math.sin(pa) * 12; ctx.lineTo(px + ox, py + oy);
              if (r3() < 0.18) { ctx.moveTo(px + ox, py + oy); ctx.lineTo(px + ox + Math.cos(pa + 1) * 9, py + oy + Math.sin(pa + 1) * 9); ctx.moveTo(px + ox, py + oy); } }
            ctx.stroke();
          });
        }
      };
      vein(g, '#5a4418', 4); vein(g, S.accent, 1.8);
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(220,180,90,${R() * 0.25})`; g.fillRect(R() * N, R() * N, 1, 1); }
      break;
    }
    case 'bloodrust': {
      g.fillStyle = S.base; g.fillRect(0, 0, N, N);
      for (let i = 0; i < 160; i++) {
        const x = R() * N, y = R() * N, r = 2 + R() * 12;
        g.fillStyle = R() < 0.55 ? `rgba(130,66,30,${0.2 + R() * 0.4})` : `rgba(70,34,18,${0.25 + R() * 0.4})`;
        wrap((ox, oy) => { g.beginPath(); g.ellipse(x + ox, y + oy, r, r * (0.5 + R()), R() * 3, 0, Math.PI * 2); g.fill(); });
      }
      // dried blood: splats + downward drips
      for (let i = 0; i < 26; i++) {
        const x = R() * N, y = R() * N, r = 3 + R() * 10, dark = R() < 0.5;
        g.fillStyle = dark ? 'rgba(60,6,6,.85)' : 'rgba(110,13,13,.8)';
        wrap((ox, oy) => {
          g.beginPath(); g.arc(x + ox, y + oy, r, 0, Math.PI * 2); g.fill();
          const dl = 10 + R() * 40; g.fillRect(x + ox - 1.2, y + oy, 2.4, dl); g.beginPath(); g.arc(x + ox, y + oy + dl, 2.2, 0, Math.PI * 2); g.fill();
          for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x + ox + (R() - 0.5) * r * 4, y + oy + (R() - 0.5) * r * 4, 0.8 + R() * 1.8, 0, Math.PI * 2); g.fill(); }
        });
      }
      grain(0.14);
      break;
    }
    case 'frost': {
      const gr = g.createLinearGradient(0, 0, 0, N);
      gr.addColorStop(0, '#a9cadb'); gr.addColorStop(0.5, S.base); gr.addColorStop(1, '#a4c6d8');
      g.fillStyle = gr; g.fillRect(0, 0, N, N);
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.35})`; g.fillRect(R() * N, R() * N, 1 + R(), 1 + R()); }
      // branching ice crystals (also on the glow layer)
      const branch = (ctx, x, y, a, len, depth, color, w) => {
        if (depth <= 0 || len < 3) return;
        const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
        ctx.strokeStyle = color; ctx.lineWidth = w;
        wrap((ox, oy) => { ctx.beginPath(); ctx.moveTo(x + ox, y + oy); ctx.lineTo(x2 + ox, y2 + oy); ctx.stroke(); });
        branch(ctx, x2, y2, a, len * 0.72, depth - 1, color, w * 0.8);
        branch(ctx, x2, y2, a + 1.05, len * 0.45, depth - 1, color, w * 0.7);
        branch(ctx, x2, y2, a - 1.05, len * 0.45, depth - 1, color, w * 0.7);
      };
      const seeds = Array.from({ length: 6 }, () => [R() * N, R() * N, R() * Math.PI * 2, 16 + R() * 14]);
      for (const [x, y, a, l] of seeds) for (let k = 0; k < 6; k++) branch(g, x, y, a + k * Math.PI / 3, l, 4, S.accent, 1.6);
      ge.globalAlpha = 0.9;
      for (const [x, y, a, l] of seeds) for (let k = 0; k < 6; k++) branch(ge, x, y, a + k * Math.PI / 3, l, 3, '#6fc8ff', 1.2);
      hasGlow = true;
      break;
    }
    case 'neon': {
      g.fillStyle = S.base; g.fillRect(0, 0, N, N); grain(0.05);
      // circuit traces: axis-aligned runs with 45° jogs and pads
      const trace = (ctx, w) => {
        const r2 = mulberry32(4242);
        ctx.lineWidth = w; ctx.lineJoin = 'miter';
        for (let k = 0; k < 16; k++) {
          ctx.strokeStyle = ctx.fillStyle = k % 3 === 0 ? S.accent2 : S.accent;
          let x = Math.round(r2() * 16) * 16, y = Math.round(r2() * 16) * 16;
          wrap((ox, oy) => {
            const r3 = mulberry32(k * 31 + 1); let px = x, py = y;
            ctx.beginPath(); ctx.moveTo(px + ox, py + oy);
            for (let s2 = 0; s2 < 5; s2++) {
              const d = Math.floor(r3() * 3), L = 16 + Math.floor(r3() * 4) * 16;
              if (d === 0) px += L; else if (d === 1) { px += L * 0.5; py += L * 0.5; } else py -= L * 0.5;
              ctx.lineTo(px + ox, py + oy);
            }
            ctx.stroke();
            ctx.beginPath(); ctx.arc(px + ox, py + oy, w * 1.6, 0, Math.PI * 2); ctx.fill();
          });
        }
      };
      trace(g, 2); trace(ge, 2); hasGlow = true;   // same traces on the emissive layer
      break;
    }
    case 'ember': {
      // charred steel with a glowing crack network (cracks also drawn on the emissive layer)
      g.fillStyle = S.base; g.fillRect(0, 0, N, N);
      for (let i = 0; i < 90; i++) { const x = R() * N, y = R() * N, r = 4 + R() * 16; g.fillStyle = `rgba(${R() < 0.5 ? '40,30,26' : '8,6,6'},${0.3 + R() * 0.4})`; wrap((ox, oy) => { g.beginPath(); g.arc(x + ox, y + oy, r, 0, Math.PI * 2); g.fill(); }); }
      grain(0.12);
      const cracks = (ctx, color, w) => {
        const r2 = mulberry32(9137);
        ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (let k = 0; k < 9; k++) {
          const x = r2() * N, y = r2() * N, a = r2() * Math.PI * 2, segs = 6 + Math.floor(r2() * 8);
          wrap((ox, oy) => {
            const r3 = mulberry32(k * 53 + 11); let px = x, py = y, pa = a;
            ctx.beginPath(); ctx.moveTo(px + ox, py + oy);
            for (let s2 = 0; s2 < segs; s2++) { pa += (r3() - 0.5) * 1.6; px += Math.cos(pa) * 10; py += Math.sin(pa) * 10; ctx.lineTo(px + ox, py + oy); }
            ctx.stroke();
          });
        }
      };
      cracks(g, '#3a1404', 4); cracks(g, S.accent, 1.4);
      ge.globalAlpha = 1; cracks(ge, '#ff7a1a', 2.2); hasGlow = true;
      break;
    }
    case 'hexgrid': {
      // brushed grey steel with an amber hex lattice (tileable: 256 = 8 hex columns)
      g.fillStyle = S.base; g.fillRect(0, 0, N, N);
      for (let y = 0; y < N; y += 2) { g.fillStyle = `rgba(255,255,255,${R() * 0.04})`; g.fillRect(0, y, N, 1); }
      const rr = N / 8 / 1.5 * 1.0, hw = Math.sqrt(3) * rr;   // flat-top hexes
      const cols = 8, rows = Math.round(N / hw);
      const hex = (cx, cy) => { g.beginPath(); for (let k = 0; k < 6; k++) { const a = (Math.PI / 3) * k; g.lineTo(cx + Math.cos(a) * rr * 0.92, cy + Math.sin(a) * rr * 0.92); } g.closePath(); };
      g.lineWidth = 1.6;
      for (let c = -1; c <= cols; c++) for (let r = -1; r <= rows; r++) {
        const cx = c * rr * 1.5 * (N / (cols * rr * 1.5)), cy = r * (N / rows) + (c % 2 ? N / rows / 2 : 0);
        hex(cx, cy);
        const lit = ((c * 7 + r * 13) & 7) === 0;
        if (lit) { g.fillStyle = 'rgba(217,164,65,.22)'; g.fill(); }
        g.strokeStyle = lit ? S.accent : 'rgba(217,164,65,.45)'; g.stroke();
      }
      grain(0.06);
      break;
    }
    default: g.fillStyle = S.base || '#444'; g.fillRect(0, 0, N, N);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4;
  let emissiveMap = null;
  if (hasGlow) { emissiveMap = new THREE.CanvasTexture(e); emissiveMap.colorSpace = THREE.SRGBColorSpace; emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping; }
  TEX[id] = { map, emissiveMap, canvas: c };
  return TEX[id];
}

const MATS = {};
function skinMats(id) {
  if (MATS[id]) return MATS[id];
  const S = skinDef(id), T = canvasTex(id);
  const opts = { map: T.map, roughness: S.rough, metalness: S.metal };
  if (T.emissiveMap) Object.assign(opts, { emissiveMap: T.emissiveMap, emissive: new THREE.Color(S.glowColor || '#ff3020'), emissiveIntensity: S.glow || 1 });
  const main = new THREE.MeshStandardMaterial(opts);
  const dark = new THREE.MeshStandardMaterial({ ...opts, color: new THREE.Color(0.55, 0.55, 0.55) });
  MATS[id] = { main, dark };
  return MATS[id];
}

/** World-scale planar UVs so the pattern has the same size on every part. */
function remapUV(mesh, scale = 4.5) {
  const geo = mesh.geometry.clone();
  const p = geo.attributes.position, n = geo.attributes.normal; let uv = geo.attributes.uv;
  if (!p || !n || !uv) return;
  if (!(uv.array instanceof Float32Array)) geo.setAttribute('uv', uv = new THREE.Float32BufferAttribute(new Float32Array(p.count * 2), 2));      // the remade guns keep theirs as whole numbers from 0 to 1
  const o = mesh.position, q = mesh.quaternion;
  const v = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), p.getY(i), p.getZ(i)).applyQuaternion(q).add(o);
    nn.set(n.getX(i), n.getY(i), n.getZ(i)).applyQuaternion(q);
    const ax = Math.abs(nn.x), ay = Math.abs(nn.y), az = Math.abs(nn.z);
    let a, b;
    if (ax >= ay && ax >= az) { a = v.z; b = v.y; } else if (ay >= az) { a = v.x; b = v.z; } else { a = v.x; b = v.y; }
    uv.setXY(i, a * scale, b * scale);
  }
  uv.needsUpdate = true;
  mesh.geometry = geo;
}

/** Melee weapons: paint blade faces + metal fittings; handles, honed edges and glowing parts keep their finish. */
const ICE = {};
function applyMeleeSkin(group, id) {
  const { main, dark } = skinMats(id); if (MELEE_SKINS[id]) main.userData.tile = skinDef(id).pattern === 'damascus' ? 15 : 9;      // repeats per metre on the baked ones: a blade is a small thing
  const keep = (m) => !m || !m.isMeshStandardMaterial || m.transparent || (m.metalness >= 0.95 && m.roughness <= 0.16) ||
    (m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0.001);
  group.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    if (Array.isArray(o.material)) {   // extruded profile: [faces, edge]
      o.material = o.material.map((m, i) => (i > 0 && keep(m)) || (i === 0 && m && !m.isMeshStandardMaterial) ? m : main);
      remapUV(o, 9);
      return;
    }
    const m = o.material, pg = paintedGun(m, id, main); if (pg) { o.material = pg; return; }      // baked blades: the pattern goes under their wear
    if (m.userData.fin === 'ice') { o.material = ICE[id] ||= finish(new THREE.MeshStandardMaterial({ color: new THREE.Color(skinDef(id).icon).multiplyScalar(1.5), metalness: 0, roughness: 0.10, transparent: true }), 'ice', { paint: main, tile: main.userData.tile }); return; }      // 氷柱: the pattern is frozen into the ice
    if (keep(m) || m.metalness < 0.5) return;                                    // grips / cord / wood / glow
    if (m.metalness >= 0.9 && m.roughness <= 0.35) return;                       // brass / satin accents
    const l = m.color.r * 0.3 + m.color.g * 0.59 + m.color.b * 0.11;
    o.material = l < 0.05 ? dark : main;
    remapUV(o, 9);
  });
}

/** Paint a freshly built gun (before attachments are added — parts keep their own finish). */
export function applySkin(group, id) {
  if (!id || !skinDef(id)) return;
  if (group.userData?.melee) { applyMeleeSkin(group, id); return; }
  const { main, dark } = skinMats(id);
  group.traverse((o) => {
    if (!o.isMesh || !o.material || !o.material.isMeshStandardMaterial) return;
    const m = o.material;
    if (m.transparent) return;                                                   // glass
    const pg = paintedGun(m, id, main); if (pg) { o.material = pg; return; }     // baked guns: the pattern goes under their wear
    if (m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0.001) return; // lenses
    if (m.metalness >= 0.9 && m.roughness <= 0.35) return;                       // brass etc.
    const l = m.color.r * 0.3 + m.color.g * 0.59 + m.color.b * 0.11;
    o.material = l < 0.05 ? dark : main;
    remapUV(o);
  });
}

/** Small swatch (data URL) for UI lists. */
export function skinSwatch(id) {
  if (!skinDef(id)) return '';
  return canvasTex(id).canvas.toDataURL('image/png');
}

export const skinOf = (it) => (it && it.skin && skinDef(it.skin) ? it.skin : null);
