// ============================================================
// GREYZONE — 北方研究施設 / NORTHERN RESEARCH SITE (second map).
// Built with the same World helper API as 旧第七物流区画 (B / C / wall / shell / stairs / lootAt ...).
//  • 研究棟 (research building): B1 parking + utility, 1F labs/offices/lobby, 2F, roof.
//    Two switchback stairwells (B1 → roof), slabs with stairwell holes.
//  • 地下搬出トンネル: freight tunnel from B1 north under the fence. Extract, needs the
//    emergency power switch in the B1 generator room (shutter opens, lights come on, loud).
//  • 屋上ヘリポート: rooftop pickup. Pay carried cash at the radio → helicopter arrives,
//    waits a limited time, then leaves for good (one-time).
//  • Extra routes: fire escape on the east wall (ground ⇄ 2F ⇄ roof), blast breach in the north wall (lab A),
//    collapsed lab-B floor = slab ramp into the B1 freight bay, 2F rest-room floor hole (drop into the cafeteria),
//    crouch-height service hatch + side door into the generator room. Dressing lives in facility-kit.js.
//  • Fenced yard: guard towers, gatehouse, vehicle hall, warehouse, container yard,
//    dormitory, substation + water tower, quarantine camp, fuel tanks, material yard.
// Height profile (terrain.js setTerrainProfile): flat ground, B1 pit under the building,
// open ramp and the tunnel.
// ============================================================
import { around } from '../around.js';
import * as THREE from 'three';
import { motorPoolWork } from './blanket-yards.js';
import { createNoise2D, mulberry32 } from '../noise.js';
import { canvasTexture, haloTexture, clamp, lerp, shuffle } from '../utils.js';
import { registerSurface } from '../surfaces.js';   // PBR texture sets (medium/high quality)
import { ITEMS, LOOT_TABLES } from '../items.js';
import { addLockedRoom } from '../doors.js';
import { deriveSafeTable } from '../keys.js';
import { chainMat } from './outskirts-kit.js';
import { dressKit, dressMap, dressGround, dressForest, dressTank, onBench } from './facility-dress.js';   // models, room finishes, snow and water (画質 中・高)
import { townLights } from './town-models.js';
import { makeDress } from './facility-kit.js';   // merged / instanced dressing (pipes, drifts, rubble, signs, glows)

export const F_HALF = 110;
export const LV = { B1: -4.2, F1: 0, F2: 4.2, RF: 8.4 };
const L_B1 = LV.B1, L_1F = LV.F1, L_2F = LV.F2, L_RF = LV.RF;
const FH = 4.2, SLAB = 0.4, WH = FH - SLAB;   // floor-to-floor, slab thickness, wall height under the slab
export const MB = { x0: -36, x1: 36, z0: -52, z1: -16 };       // research building footprint (B1 pit too)
export const RAMP = { x0: -32, x1: -24, z0: -16, z1: 6 };       // open ramp down to B1 (descends northwards)
export const TUN = { x0: 20, x1: 26, z0: -114, z1: -52 };       // freight tunnel at B1 level
const inR = (r, x, z) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
const HELI_COST = 20000;

/** Ground height for this map (registered with terrain.js). */
export function facilityHeight(x, z) {
  if (inR(MB, x, z) || inR(TUN, x, z)) return L_B1;
  if (inR(RAMP, x, z)) return (L_B1 * (RAMP.z1 - z)) / (RAMP.z1 - RAMP.z0);
  return 0;
}

// stairwells: inner rect x0..x1, z WN..WS; lane A (flight up north) / lane B (flight up south)
const WS = -36.1, WN = WS - 6.08;
const WELLS = [
  { x0: -35.8, x1: -32.8, a: -35.1, b: -33.5, d0: -34.4, d1: -34.2, door: -34.3 },
  { x0: 32.8, x1: 35.8, a: 35.1, b: 33.5, d0: 34.2, d1: 34.4, door: 34.3 },
];

// ------------------------------------------------------------ keys for the locked rooms
// Card ladder of this map (low → high): kc_fac_srv 青 (1F サーバー室) → kc_fac_bio 紫 (B1 検体保管庫) → kc_fac_dir 黒 (2F 所長室).
// `map` = the map a key belongs to: full drop rate here, 1/3 on other maps (high-rate.js mapKeyFactor).
const FAC_KEYS = {
  kc_fac_srv: {
    name: '研究棟サーバー室カード〈青〉', short: '青カード', type: 'key', card: true, map: 'facility', tier: 1, w: 1, h: 1, uses: 160, price: 185000, buyMul: 2.2,
    opens: 'fac_server', opensName: '研究棟1階 サーバー室', area: '北方研究施設', color: '#3a78c0',
    desc: '北方研究施設・研究棟1階のサーバー室に対応する認証カード。研究データとGPUが残されているという。',
  },
  kc_fac_bio: {
    name: '検体保管庫カード〈紫〉', short: '紫カード', type: 'key', card: true, map: 'facility', tier: 2, w: 1, h: 1, uses: 120, price: 880000, buyMul: 2.2,
    opens: 'fac_specimen', opensName: '研究棟B1 検体保管庫', area: '北方研究施設', color: '#8a5ac8',
    desc: '北方研究施設・地下駐車場の奥、西階段裏にある検体保管庫の認証カード。凍結された検体と研究班の金庫、警備隊の物資が封じられている。',
  },
  kc_fac_dir: {
    name: '所長室カード〈黒〉', short: '黒カード', type: 'key', card: true, map: 'facility', tier: 3, w: 1, h: 1, uses: 100, price: 2900000, noTrade: true, buyMul: 2.2,
    opens: 'fac_director', opensName: '研究棟2階 所長室', area: '北方研究施設', color: '#565b66',
    desc: '北方研究施設・研究棟2階の所長室を開く最上級カード。闇市の「夜鷹」で買える（買い取りはしない）。撤収の夜に所長が運び出せなかった最高機密金庫が二基、手付かずで残る。',
  },
  key_fac_arc: {
    name: '研究棟 資料室の鍵', short: '資料室', type: 'key', map: 'facility', w: 1, h: 1, uses: 150, price: 64000, buyMul: 2.4,
    opens: 'fac_archive', opensName: '研究棟2階 資料室', area: '北方研究施設', color: '#a08458',
    desc: '北方研究施設・研究棟2階の資料室の鍵。撤収時に持ち出せなかった機密資料と金庫が眠る。',
  },
};
const FAC_KEY_DROPS = {
  filing: [['key_fac_arc', 0.5], ['kc_fac_srv', 0.07], ['kc_fac_bio', 0.04]],
  jacket: [['key_fac_arc', 0.25], ['kc_fac_bio', 0.012]],
  safe: [['kc_fac_srv', 0.25], ['kc_fac_bio', 0.16], ['kc_fac_dir', 0.05]],
  computer: [['kc_fac_srv', 0.07], ['kc_fac_bio', 0.05], ['kc_fac_dir', 0.025]],
  medcase: [['kc_fac_bio', 0.03]],
};
for (const [id, d] of Object.entries(FAC_KEYS)) if (!ITEMS[id]) ITEMS[id] = d;
// safes of the locked rooms: 高級金庫 with this map's cards — the lower room can hold the next card up
deriveSafeTable('lk_fac_safe1', { cards: [['kc_fac_bio', 0.3], ['kc_fac_dir', 0.05]] });   // サーバー室 / 資料室
deriveSafeTable('lk_fac_safe2', { cards: [['kc_fac_dir', 0.18], ['kc_fac_bio', 0.1]] });   // 検体保管庫
for (const [table, list] of Object.entries(FAC_KEY_DROPS)) {
  const t = LOOT_TABLES[table];
  if (t) for (const e of list) if (!t.items.some((x) => x[0] === e[0])) t.items.push(e);
}

// ------------------------------------------------------------ materials (created once, shared by rebuilds)
const WUV = 1 / FH;   // interior wall texture: one tile per storey (dado band lines up on every floor)
let MATS = null;
function mats(w) {
  if (!MATS) {
    const rnd = Math.random;
    const tile = canvasTexture(256, (c, W, H) => {
      c.fillStyle = '#b9bcb4'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '60,60,55' : '255,255,250'},${rnd() * 0.08})`; c.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 5, 2 + rnd() * 5); }
      for (let i = 0; i < 9; i++) { c.fillStyle = `rgba(80,70,52,${rnd() * 0.14})`; c.beginPath(); c.arc(rnd() * W, rnd() * H, 10 + rnd() * 34, 0, 7); c.fill(); }
      c.strokeStyle = 'rgba(58,60,58,0.5)'; c.lineWidth = 2;
      for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo((i * W) / 4, 0); c.lineTo((i * W) / 4, H); c.stroke(); c.beginPath(); c.moveTo(0, (i * H) / 4); c.lineTo(W, (i * H) / 4); c.stroke(); }
    });
    const chain = canvasTexture(128, (c, W, H) => {
      c.clearRect(0, 0, W, H);
      c.strokeStyle = 'rgba(160,165,165,1)'; c.lineWidth = 3;
      for (let i = -W; i < W * 2; i += 16) {
        c.beginPath(); c.moveTo(i, 0); c.lineTo(i + H, H); c.stroke();
        c.beginPath(); c.moveTo(i, H); c.lineTo(i + H, 0); c.stroke();
      }
    });
    // snow: bright, faint blue shadows and sparkle grain (canvas only: identical on every quality level)
    const snowTex = canvasTexture(256, (c, W, H) => {
      c.fillStyle = '#eef1f3'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 40; i++) { const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(150,170,195,${0.05 + rnd() * 0.08})`); g.addColorStop(1, 'rgba(150,170,195,0)'); c.save(); c.translate(rnd() * W, rnd() * H); c.scale(14 + rnd() * 40, 8 + rnd() * 20); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore(); }
      for (let i = 0; i < 2600; i++) { const v = rnd(); c.fillStyle = v < 0.5 ? `rgba(120,135,150,${rnd() * 0.16})` : `rgba(255,255,255,${rnd() * 0.6})`; c.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1 + rnd() * 2); }
    });
    // interior wall: off-white paint over a grey-green dado, skirting, drips and scuffs (bottom of the canvas = floor)
    const wallTex = canvasTexture(512, (c, W, H) => {
      c.fillStyle = '#d6d8cf'; c.fillRect(0, 0, W, H);
      const dado = H * (1 - 1.15 / FH);
      c.fillStyle = '#8c9890'; c.fillRect(0, dado, W, H - dado);
      c.fillStyle = '#5d6660'; c.fillRect(0, dado - 5, W, 6);
      c.fillStyle = '#34383a'; c.fillRect(0, H - 13, W, 13);
      for (let i = 0; i < 2400; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '40,40,36' : '255,255,250'},${rnd() * 0.05})`; c.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 6, 2 + rnd() * 6); }
      for (let i = 0; i < 26; i++) {   // water streaks from the ceiling
        const x = 20 + rnd() * (W - 40), l = 60 + rnd() * 260, wd = 3 + rnd() * 14, g = c.createLinearGradient(0, 30, 0, 30 + l);
        g.addColorStop(0, `rgba(92,78,54,${0.1 + rnd() * 0.16})`); g.addColorStop(1, 'rgba(92,78,54,0)'); c.fillStyle = g; c.fillRect(x, 30, wd, l);
      }
      const g2 = c.createLinearGradient(0, H - 120, 0, H); g2.addColorStop(0, 'rgba(50,46,40,0)'); g2.addColorStop(1, 'rgba(50,46,40,0.4)'); c.fillStyle = g2; c.fillRect(0, H - 120, W, 120);
      for (let i = 0; i < 30; i++) { c.strokeStyle = `rgba(40,40,38,${0.08 + rnd() * 0.2})`; c.lineWidth = 1 + rnd() * 2; const x = 10 + rnd() * (W - 80), y = dado + 10 + rnd() * (H - dado - 40); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 10 + rnd() * 60, y + (rnd() - 0.5) * 8); c.stroke(); }
      for (let i = 0; i < 4; i++) { c.fillStyle = `rgba(200,204,196,${0.25 + rnd() * 0.2})`; c.beginPath(); c.ellipse(30 + rnd() * (W - 80), dado + 20 + rnd() * 50, 8 + rnd() * 22, 5 + rnd() * 12, rnd() * 3, 0, 7); c.fill(); }   // peeled paint
    });
    const ceilTex = canvasTexture(256, (c, W, H) => {
      c.fillStyle = '#b4b6ae'; c.fillRect(0, 0, W, H);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const k = rnd(), x = (i * W) / 4, y = (j * H) / 4;
        if (k < 0.07) { c.fillStyle = '#17181a'; c.fillRect(x, y, W / 4, H / 4); }                                          // missing tile
        else if (k < 0.3) { c.fillStyle = `rgba(110,90,56,${0.12 + rnd() * 0.25})`; c.beginPath(); c.arc(x + rnd() * 64, y + rnd() * 64, 8 + rnd() * 22, 0, 7); c.fill(); }
      }
      for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(50,50,46,${rnd() * 0.12})`; c.fillRect(rnd() * W, rnd() * H, 1.5, 1.5); }
      c.strokeStyle = '#74776f'; c.lineWidth = 3;
      for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo((i * W) / 4, 0); c.lineTo((i * W) / 4, H); c.stroke(); c.beginPath(); c.moveTo(0, (i * H) / 4); c.lineTo(W, (i * H) / 4); c.stroke(); }
    });
    const linoTex = canvasTexture(256, (c, W, H) => {
      c.fillStyle = '#9aa69c'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '50,60,54' : '225,235,225'},${rnd() * 0.12})`; c.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1 + rnd() * 2); }
      for (let i = 0; i < 14; i++) { c.strokeStyle = `rgba(30,32,30,${0.08 + rnd() * 0.14})`; c.lineWidth = 1 + rnd() * 3; c.beginPath(); const x = rnd() * W, y = rnd() * H; c.moveTo(x, y); c.quadraticCurveTo(x + 40 * (rnd() - 0.5), y + 40 * (rnd() - 0.5), x + 90 * (rnd() - 0.5), y + 90 * (rnd() - 0.5)); c.stroke(); }
      for (let i = 0; i < 5; i++) { c.fillStyle = `rgba(70,58,40,${rnd() * 0.16})`; c.beginPath(); c.arc(rnd() * W, rnd() * H, 12 + rnd() * 30, 0, 7); c.fill(); }
      c.strokeStyle = 'rgba(60,70,62,0.4)'; c.lineWidth = 1.5; c.strokeRect(0, 0, W, H);
    });
    const carpetTex = canvasTexture(128, (c, W, H) => {
      c.fillStyle = '#4d545c'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '20,24,30' : '130,140,150'},${rnd() * 0.25})`; c.fillRect(rnd() * W, rnd() * H, 1.5, 1.5); }
      for (let i = 0; i < 4; i++) { c.fillStyle = `rgba(30,26,22,${rnd() * 0.25})`; c.beginPath(); c.arc(rnd() * W, rnd() * H, 8 + rnd() * 20, 0, 7); c.fill(); }
    });
    const hazardTex = canvasTexture(64, (c, W, H) => {
      c.fillStyle = '#c9a51e'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#17171a';
      for (let i = -2; i < 4; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32 + 16, 0); c.lineTo(i * 32 + 16 + H, H); c.lineTo(i * 32 + H, H); c.closePath(); c.fill(); }
      for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(60,50,40,${rnd() * 0.2})`; c.fillRect(rnd() * W, rnd() * H, 3 + rnd() * 8, 2 + rnd() * 5); }
    });
    MATS = {
      tile: new THREE.MeshStandardMaterial({ map: tile, roughness: 0.55 }),
      fence: new THREE.MeshStandardMaterial({ map: chain, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6 }),
      lamp: new THREE.MeshStandardMaterial({ color: '#cfd3c8', emissive: new THREE.Color('#fff2d8'), emissiveIntensity: 0.06, roughness: 0.4 }),
      lampRed: new THREE.MeshStandardMaterial({ color: '#3a1010', emissive: new THREE.Color('#ff2a18'), emissiveIntensity: 1.5 }),
      led: new THREE.MeshStandardMaterial({ color: '#0b120d', emissive: new THREE.Color('#36ff74'), emissiveIntensity: 1.1, roughness: 0.4 }),
      ground: new THREE.MeshStandardMaterial({ vertexColors: true, map: snowTex, roughness: 0.96 }),
      snow: new THREE.MeshStandardMaterial({ vertexColors: true, map: snowTex, color: '#e4e9ee', roughness: 0.95 }),
      snowI: new THREE.MeshStandardMaterial({ map: snowTex, color: '#dfe5ea', roughness: 0.95 }),
      wallp: new THREE.MeshStandardMaterial({ vertexColors: true, map: wallTex, roughness: 0.8 }),
      ceil: new THREE.MeshStandardMaterial({ map: ceilTex, roughness: 0.95 }),
      lino: new THREE.MeshStandardMaterial({ map: linoTex, roughness: 0.45 }),
      carpet: new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 1 }),
      hazard: new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.7 }),
      pane: new THREE.MeshStandardMaterial({ color: '#9fc0c8', roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }),
      tankGlow: new THREE.MeshStandardMaterial({ color: '#2a2817', emissive: new THREE.Color('#a89a58'), emissiveIntensity: 0.40, roughness: 0.2, transparent: true, opacity: 0.72, depthWrite: false }),
      screen: new THREE.MeshStandardMaterial({ color: '#0a0e12', emissive: new THREE.Color('#4a86c8'), emissiveIntensity: 0.5, roughness: 0.3 }),
      ramp: new THREE.MeshStandardMaterial({ color: '#7a7a76', roughness: 0.95 }),
      tank: new THREE.MeshStandardMaterial({ color: '#a9aea6', roughness: 0.6, metalness: 0.4 }),
      heli: new THREE.MeshStandardMaterial({ color: '#3c4436', roughness: 0.6, metalness: 0.35 }),
      heliDark: new THREE.MeshStandardMaterial({ color: '#16191a', roughness: 0.4, metalness: 0.5 }),
      glass: new THREE.MeshStandardMaterial({ color: '#283338', roughness: 0.1, metalness: 0.8 }),
    };
    registerSurface(MATS.tile, 'tile_light', { tint: 2.0 });
  }
  if (MATS.ramp.map !== w.M.asphalt.map) { MATS.ramp.map = w.M.asphalt.map; MATS.ramp.needsUpdate = true; }
  registerSurface(MATS.ramp, 'asphalt', { tint: 0.9 });
  if (w.props.on) { w.M.fence0 ||= chainMat(); MATS.fence1 = w.M.fence0; }
  for (const k of ['tile', 'fence', 'lamp', 'lampRed', 'led', 'snow', 'wallp', 'ceil', 'lino', 'carpet', 'hazard', 'pane', 'tankGlow', 'screen']) if (!w.props.on || !/^(ceil|carpet|fence)$/.test(k)) w.M[k] = MATS[k];   // on: the shared finishes of world.js
  if (w.props.on) w.M.fence = MATS.fence1;
  return MATS;
}

// ------------------------------------------------------------ small helpers
const D = (at, wd = 1.2, h = 2.25) => ({ at, w: wd, y0: 0, y1: h });
const WIN = (at, wd = 2.2, y0 = 1.0, y1 = 2.4, o) => ({ at, w: wd, y0, y1, ...o });
const IWC = { color: '#a9ada3' };
const PI = Math.PI;
const SNOW = { collide: false, uvs: 0.4 };

/** Rectangle minus axis-aligned holes → list of rectangles. */
function rectMinus(r, holes) {
  const xs = [...new Set([r.x0, r.x1, ...holes.flatMap((h) => [h.x0, h.x1]).filter((v) => v > r.x0 && v < r.x1)])].sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1], m = (a + b) / 2;
    const hz = holes.filter((h) => h.x0 < m && h.x1 > m).map((h) => [Math.max(r.z0, h.z0), Math.min(r.z1, h.z1)]).sort((p, q) => p[0] - q[0]);
    let z = r.z0;
    for (const [h0, h1] of hz) { if (h0 > z) out.push({ x0: a, z0: z, x1: b, z1: h0 }); z = Math.max(z, h1); }
    if (z < r.z1) out.push({ x0: a, z0: z, x1: b, z1: r.z1 });
  }
  return out;
}

function makeKit(w, Dr) {
  const R = mulberry32(7711);
  const NC = { collide: false };
  const K = {
    R,
    /** One old look (fn, it still builds the colliders) shown as model n filling the box (x, y, z = middle of its foot; wd, h, d). q = quarter turns, 0 = front +z. */
    as(n, q, x, y, z, wd, h, d, fn, m) { return w.look(n, fn, (place) => K.into(place, n, q, x, y, z, wd, h, d, m)); },
    /** Sandbag wall over the box B(x0, 0, z0, x1, h, z1): overlapping modelled stretches. */
    bags(x0, z0, x1, z1, h, y = 0) { w.look(['sandbags_a', 'sandbags_b'], () => w.B(x0, y, z0, x1, y + h, z1, 'sandbag', { uvs: 0.5 }), (place) => {
      const X = x1 - x0 > z1 - z0, len = X ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(len / 1.25)), st = len / n;
      for (let i = 0; i < n; i++) { const t = -len / 2 + (i + 0.5) * st, a = X ? (x0 + x1) / 2 + t : (x0 + x1) / 2, b = X ? (z0 + z1) / 2 : (z0 + z1) / 2 + t; place(w.hash(a, b) < 0.5 ? 'sandbags_a' : 'sandbags_b', a, y, b, (X ? 0 : PI / 2) + (i % 2 ? PI : 0), { s: [st * 1.16 / 1.67, h / 1.2 * (0.97 + 0.08 * w.hash(b, a)), Math.max(0.8, (X ? z1 - z0 : x1 - x0) * 1.08)] }); } }); },
    slab(r, top, mat = 'tile') {
      w.B(r.x0, top - SLAB, r.z0, r.x1, top, r.z1, 'concreteDark');
      w.B(r.x0, top, r.z0, r.x1, top + 0.012, r.z1, mat, { collide: false });
    },
    /** Interior wall (0.2 m) with door frames for its door openings. */
    iw(axis, fixed, a0, a1, L, ops = [], o = IWC, mat = 'wallp') {
      const n = w.windows?.length || 0;
      w.wall(axis, fixed, a0, a1, L, WH, 0.2, mat, ops, { uvs: WUV, ...o });
      if (w.windows) w.windows.length = n;   // interior glazing is not a lit window at night
      for (const p of ops) if (!(p.y0 > 0.3) && p.w <= 2.6 && (p.y1 ?? 2.2) < 2.9) K.frame(axis, fixed, p.at, p.w, L, p.y1 ?? 2.2, 0.2);
    },
    /** Door frame (visual, sits inside the wall thickness). */
    frame(axis, fixed, at, wd, L, h, t, color = '#3b4248') {
      const a = at - wd / 2, b = at + wd / 2, e = t / 2 + 0.025, o = { collide: false, color };
      const P = (u0, y0, u1, y1) => (axis === 'x' ? w.B(u0, y0, fixed - e, u1, y1, fixed + e, 'paint', o) : w.B(fixed - e, y0, u0, fixed + e, y1, u1, 'paint', o));
      P(a - 0.05, L, a + 0.02, L + h + 0.06); P(b - 0.02, L, b + 0.05, L + h + 0.06); P(a, L + h - 0.02, b, L + h + 0.06);
    },
    /** Ceiling lamp of the camera-follow light pool (src/indoor-lights.js): one fixture exactly at (x, z). */
    light(x, z, L, h = WH - 0.04) { (w.rooms ||= []).push({ x0: x - 2.4, z0: z - 2.4, x1: x + 2.4, z1: z + 2.4, y0: L, h }); },
    /** Dead fluorescent tube (lights up with the emergency power). */
    lamp(x, y, z, alongZ = false, red = false) {
      if (alongZ) w.B(x - 0.15, y - 0.09, z - 0.6, x + 0.15, y - 0.03, z + 0.6, red ? 'lampRed' : 'lamp', NC);
      else w.B(x - 0.6, y - 0.09, z - 0.15, x + 0.6, y - 0.03, z + 0.15, red ? 'lampRed' : 'lamp', NC);
      if (red && !w.props.on) Dr.glow(x, y - 0.2, z, '#ff3018');   // (the bloom of the tube itself is enough; the disc was cut in half by the ceiling)
    },
    floor(x0, z0, x1, z1, L, mat, uvs = 0.25) { w.B(x0, L + 0.012, z0, x1, L + 0.022, z1, mat, { collide: false, uvs }); },
    desk(x, y, z, rot = false, mon = 0) {
      const dw = rot ? 0.8 : 1.6, dd = rot ? 1.6 : 0.8;
      w.C(x, y, z, dw, 0.75, dd, 'wood', { visible: false });
      w.C(x, y + 0.69, z, dw, 0.06, dd, 'wood', NC);
      for (const s of [-1, 1]) { if (rot) w.C(x, y, z + s * 0.6, 0.7, 0.69, 0.36, 'paint', { color: '#596068', collide: false }); else w.C(x + s * 0.6, y, z, 0.36, 0.69, 0.7, 'paint', { color: '#596068', collide: false }); }
      if (mon) {
        const s = mon;   // +1 / −1: which side the screen faces
        if (rot) { w.C(x - s * 0.18, y + 0.75, z, 0.05, 0.36, 0.52, 'paint', { color: '#14171a', collide: false }); w.C(x - s * 0.18 + s * 0.03, y + 0.8, z, 0.012, 0.27, 0.44, R() < 0.3 ? 'screen' : 'paint', { color: '#07090b', collide: false }); }
        else { w.C(x, y + 0.75, z - s * 0.18, 0.52, 0.36, 0.05, 'paint', { color: '#14171a', collide: false }); w.C(x, y + 0.8, z - s * 0.18 + s * 0.03, 0.44, 0.27, 0.012, R() < 0.3 ? 'screen' : 'paint', { color: '#07090b', collide: false }); }
      }
    },
    chair(x, y, z, yaw = 0, fallen = false, color = '#2e3b4c') {
      if (fallen) { w.C(x, y, z, 0.5, 0.28, 0.62, 'paint', { color, noNav: true }); w.C(x + 0.1, y + 0.1, z + 0.36, 0.05, 0.05, 0.3, 'metal', NC); return; }
      const bx = Math.round(Math.sin(yaw)), bz = Math.round(Math.cos(yaw));
      w.C(x, y, z, 0.44, 0.45, 0.44, 'paint', { visible: false, noNav: true });
      w.C(x, y + 0.39, z, 0.44, 0.07, 0.44, 'paint', { color, collide: false });
      w.C(x, y, z, 0.07, 0.39, 0.07, 'metal', NC);
      w.C(x - bx * 0.2, y + 0.46, z - bz * 0.2, bx ? 0.05 : 0.42, 0.44, bx ? 0.42 : 0.05, 'paint', { color, collide: false });
    },
    bench(x, y, z, wd, dp, color = '#d0d3cc') {
      w.C(x, y, z, wd, 0.86, dp, 'paint', { color });
      w.C(x, y + 0.86, z, wd + 0.04, 0.05, dp + 0.04, 'paint', { color: '#2c2f30', collide: false });
      w.C(x, y + 0.1, z, wd + 0.01, 0.04, dp + 0.01, 'paint', { color: '#6a7068', collide: false });
    },
    /** Glassware / small instruments on a bench top (visual). */
    labware(x, y, z, wd, dp, n = 5) {
      for (let i = 0; i < n; i++) {
        const px = x + (R() - 0.5) * (wd - 0.4), pz = z + (R() - 0.5) * (dp - 0.3), k = R();
        if (k < 0.4) Dr.cyl(px, y, pz, 0.04 + R() * 0.04, 0.12 + R() * 0.2, ['#b8d4d8', '#d8c8a0', '#a8c8a8', '#c8a8a0'][Math.floor(R() * 4)], 'y', 8);
        else if (k < 0.7) w.C(px, y, pz, 0.3 + R() * 0.2, 0.18 + R() * 0.2, 0.28, 'paint', { color: R() < 0.5 ? '#dfe1da' : '#6d7478', collide: false });
        else w.C(px, y, pz, 0.34, 0.04, 0.24, 'paint', { color: '#e8e6da', collide: false });
      }
    },
    locker(x, y, z, n, alongZ = false, color = '#4f5d52', h = 1.9) {
      const len = n * 0.42;
      if (alongZ) w.C(x, y, z, 0.5, h, len, 'paint', { color }); else w.C(x, y, z, len, h, 0.5, 'paint', { color });
      for (let i = 1; i < n; i++) { const o = -len / 2 + i * 0.42; if (alongZ) w.C(x, y + 0.05, z + o, 0.52, h - 0.1, 0.02, 'paint', { color: '#22282a', collide: false }); else w.C(x + o, y + 0.05, z, 0.02, h - 0.1, 0.52, 'paint', { color: '#22282a', collide: false }); }
    },
    /** Shelving along x from x0 (length len) centred on z. */
    rack(x0, z, len, y, h = 2.6, depth = 1.0, color = '#2f5a8a') {
      for (let i = 0; i <= len + 0.01; i += len / Math.max(1, Math.round(len / 2.4))) {
        w.C(x0 + i, y, z - depth / 2 + 0.05, 0.08, h, 0.08, 'paint', { color, collide: !w._ghost });
        w.C(x0 + i, y, z + depth / 2 - 0.05, 0.08, h, 0.08, 'paint', { color, collide: !w._ghost });
      }
      for (const sy of [0.12, 1.1, 2.0, h - 0.06]) if (sy < h) w.B(x0, y + sy, z - depth / 2, x0 + len, y + sy + 0.05, z + depth / 2, 'paint', { color: '#8a6a3a', collide: sy > 0.5 && !w._ghost });
      w.shelfBlock(x0, y, z - depth / 2, x0 + len, y + 1.15, z + depth / 2);
      for (let i = 0.3; i < len - 0.7; i += 1.1) for (const sy of [0.17, 1.15, 2.05]) if (sy < h - 0.4 && R() < 0.6) {
        const k = R();
        if (k < 0.6) w.C(x0 + i + 0.4, y + sy, z, 0.7 + R() * 0.3, 0.35 + R() * 0.4, depth * 0.7, 'wood', NC);
        else if (k < 0.8) w.C(x0 + i + 0.4, y + sy, z, 0.6, 0.3 + R() * 0.3, depth * 0.6, 'paint', { color: ['#3a5a48', '#6a3a2a', '#c8c4b4'][Math.floor(R() * 3)], collide: false });
        else for (const dx of [0, 0.3]) Dr.cyl(x0 + i + 0.25 + dx, y + sy, z, 0.13, 0.4, '#3a4a6a', 'y', 8);
      }
    },
    /** Oil drum / gas bottle (cylinder visual + box collider). */
    drum(x, y, z, color = '#7a3a2a', r = 0.3, h = 0.9) {
      Dr.cyl(x, y, z, r, h, color, 'y', 12); Dr.cyl(x, y + h, z, r * 0.94, 0.02, '#2a2c2c', 'y', 12);
      w.B(x - r * 0.9, y, z - r * 0.9, x + r * 0.9, y + h, z + r * 0.9, 'metal', { visible: false, noNav: h < 0.4 });
    },
    pallet(x, y, z, load = 1.0, mat = 'wood') {
      w.C(x, y, z, 1.2, 0.14, 1.2, 'wood');
      if (load > 0) w.C(x, y + 0.14, z, 1.1, load, 1.1, mat, mat === 'paint' ? { color: '#c9c4b0' } : {});
    },
    /** Pipe run (visual, overhead or along a wall). */
    pipe(axis, a0, a1, f1, y, r = 0.07, color = '#6c7274') {
      if (axis === 'x') Dr.cyl(a0, y, f1, r, a1 - a0, color, 'x', 8); else if (axis === 'z') Dr.cyl(f1, y, a0, r, a1 - a0, color, 'z', 8); else Dr.cyl(a0, y, a1, r, f1, color, 'y', 8);
    },
    papers(x0, z0, x1, z1, y, n = 8) {
      for (let i = 0; i < n; i++) { const s = R() < 0.5; w.C(x0 + R() * (x1 - x0), y + 0.022 + i * 0.0006, z0 + R() * (z1 - z0), s ? 0.21 : 0.3, 0.004, s ? 0.3 : 0.21, 'paint', { color: R() < 0.8 ? '#8f8c80' : '#7f7460', collide: false }); }
    },
    shards(x0, z0, x1, z1, y, n = 8) {
      for (let i = 0; i < n; i++) w.C(x0 + R() * (x1 - x0), y + 0.024, z0 + R() * (z1 - z0), 0.08 + R() * 0.2, 0.006, 0.06 + R() * 0.16, 'pane', NC);
    },
    /** Simple car/van at height y. along: 'z' or 'x'. snow: frozen in (snow cap + drift). */
    car(x, y, z, along = 'z', kind = 'car', color = null, snow = false) {
      const col = color || ['#5a6a5a', '#6a5a4a', '#3a4a5a', '#7a7a72', '#5a2a2a', '#9a9a92', '#2f3a2f'][Math.floor(w.rnd() * 7)];
      const P = (lx0, y0, lz0, lx1, y1, lz1, mat, o) => (along === 'z' ? w.B(x + lx0, y + y0, z + lz0, x + lx1, y + y1, z + lz1, mat, o) : w.B(x + lz0, y + y0, z + lx0, x + lz1, y + y1, z + lx1, mat, o));
      if (kind === 'van') {
        P(-1.0, 0.35, -2.6, 1.0, 2.3, 2.6, 'paint', { color: color || '#c8c8c0' });
        P(-0.95, 1.5, 2.6, 0.95, 2.1, 2.62, 'paint', { color: '#1c2226', collide: false });
        P(-1.01, 1.5, 1.2, 1.01, 2.1, 2.3, 'paint', { color: '#1c2226', collide: false });
        P(-1.02, 0.35, -2.62, 1.02, 0.6, 2.62, 'paint', { color: '#2a2c2c', collide: false });
        if (snow) P(-0.98, 2.3, -2.55, 0.98, 2.44, 2.55, 'snow', SNOW);
      } else {
        P(-0.9, 0.3, -2.2, 0.9, 1.0, 2.2, 'paint', { color: col });
        P(-0.85, 1.0, -1.0, 0.85, 1.5, 1.1, 'paint', { color: col });
        P(-0.86, 1.08, -1.02, 0.86, 1.44, 1.12, 'paint', { color: '#1c2226', collide: false });        // glazing band
        P(-0.8, 1.0, -0.2, 0.8, 1.505, 0.3, 'paint', { color: col, collide: false });                    // roof pillar strip
        P(-0.92, 0.3, -2.22, 0.92, 0.5, 2.22, 'paint', { color: '#222426', collide: false });           // bumpers / sills
        for (const s of [-0.6, 0.6]) { P(s - 0.16, 0.66, 2.2, s + 0.16, 0.82, 2.215, 'paint', { color: '#d8d4b8', collide: false }); P(s - 0.16, 0.66, -2.215, s + 0.16, 0.82, -2.2, 'paint', { color: '#6a1a16', collide: false }); }
        if (snow) { P(-0.83, 1.5, -0.95, 0.83, 1.62, 1.05, 'snow', SNOW); P(-0.86, 1.0, 1.15, 0.86, 1.09, 2.15, 'snow', SNOW); P(-0.86, 1.0, -2.15, 0.86, 1.08, -1.05, 'snow', SNOW); }
      }
      for (const [wx, wz] of [[-0.95, -1.5], [0.95, -1.5], [-0.95, 1.5], [0.95, 1.5]]) P(wx - 0.12, 0, wz - 0.33, wx + 0.12, 0.66, wz + 0.33, 'paint', { color: '#141414', collide: false });
      if (snow) { if (along === 'z') Dr.drift(x, y, z - 0.2, 1.7, 3.0, 0.3, 0); else Dr.drift(x - 0.2, y, z, 3.0, 1.7, 0.3, 0); }
    },
    /** Floodlight mast: lamp head glows once the emergency power is on. */
    flood(x, z, h = 7, dx = 0, dz = 1) {
      Dr.cyl(x, 0, z, 0.09, h, '#4a5054', 'y', 8);
      w.C(x, 0, z, 0.22, 2.0, 0.22, 'metal', { visible: false });
      w.C(x + dx * 0.3, h - 0.25, z + dz * 0.3, 0.7, 0.3, 0.7, 'paint', { color: '#2a2e30', collide: false });
      w.C(x + dx * 0.45, h - 0.33, z + dz * 0.45, 0.5, 0.06, 0.5, 'lamp', NC);
      Dr.glow(x + dx * 0.45, h - 0.4, z + dz * 0.45, '#ffe6b8', true);
      Dr.drift(x, 0, z, 0.7, 0.7, 0.2);
    },
  };
  return K;
}

// ============================================================ build
/** Build the whole map into World `w` (called from the World constructor). */
export function buildFacility(w) {
  const M = mats(w);
  const Dr = makeDress(w, M);
  const K = makeKit(w, Dr);
  SNOW.visible = !w.props.on;            // the snow on top of things is a layer of the materials then (src/ash.js), not slabs
  dressKit(w, K, Dr);
  w.half = F_HALF;
  const rt = new FacilityRuntime(w, M);
  w.rt = rt;
  w.mapView = MAP_VIEW;

  const tint = ground(w, M);
  roads(w, K, Dr);
  researchBuilding(w, K, M, rt, Dr);
  fireEscape(w, K, Dr);
  tunnel(w, K, M, rt, Dr);
  perimeter(w, K, Dr);
  towers(w, Dr);
  gatehouse(w, K, Dr);
  vehicleHall(w, K, Dr);
  warehouse(w, K, Dr);
  containerYard(w, Dr);
  for (const [L, ...rows] of EXTRA_LOOT) for (const [type, x, z, rot = 0, dy = 0] of rows) w.lootAt(type, x, L + dy, z, rot);   // extra loot table
  dormitory(w, K, Dr);
  substation(w, K, M, Dr);
  quarantineCamp(w, K, Dr);
  northYard(w, K, M, Dr);
  southYard(w, K, M, Dr);
  scatter(w, K, Dr);
  forest(w);
  dressMap(w, K, Dr, M, ROADS, tint, { 0: [HOLE_1F], 4.2: [HOLE_2F] }, rectMinus);
  const fx = Dr.finish();
  rt.glowPower = fx.glowPower;
  if (rt.glowPower) rt.glowPower.visible = false;

  w.extracts = [
    { name: '正門ゲート', x: 0, z: 110.6, r: 4.5, lamp: [-6.9, 108.6] },
    { name: '東フェンスの破れ目', x: 110.6, z: -80, r: 2.8 },
    { name: '西の排水路', x: -110.6, z: 60, r: 2.8 },
    { name: '地下搬出トンネル', x: 23, z: -109.5, y: L_B1, r: 3, cond: 'power', noLamp: true },
    { name: '屋上ヘリポート', x: 0, z: -34, y: L_RF, r: 4.5, cond: 'heli', noLamp: true },
  ];
  const SP = [
    ['南ゲート西の林縁', -30, 104], ['南東の資材置場裏', 90, 97], ['東フェンス沿い', 104, 40], ['変電所の東', 104, -24],
    ['北東の給水塔下', 84, -104], ['北壁沿いの燃料置場', -6, -104], ['北西の宿舎裏', -80, -104], ['西フェンス沿い', -104, -14],
    ['西の排水路脇', -104, 30], ['南西の検疫区画裏', -58, 104],
  ];
  w.playerSpawns = SP.map(([name, x, z]) => ({ name, x, z, yaw: Math.atan2(x, z) }));
  w.pois.push(
    // research building 1F (nav grid is ground level)
    { x: -26, z: -34 }, { x: 0, z: -34 }, { x: 26, z: -34 }, { x: 0, z: -22 }, { x: -28, z: -24 }, { x: -13, z: -24 }, { x: 13, z: -24 }, { x: 28, z: -22 },
    { x: -21, z: -40 }, { x: 21, z: -41 },
    // yard
    { x: 0, z: 92 }, { x: -48, z: 0 }, { x: -28, z: 12 }, { x: 62, z: 24 }, { x: 40, z: 44 }, { x: -78, z: -38 }, { x: -80, z: 8 }, { x: -80, z: -76 },
    { x: 80, z: -34 }, { x: 56, z: -74 }, { x: -74, z: 74 }, { x: -24, z: -74 }, { x: 22, z: -74 }, { x: 78, z: 78 }, { x: 24, z: 70 }, { x: -24, z: 66 },
    { x: 90, z: 10 }, { x: -96, z: 40 }, { x: 48, z: -50 }, { x: -50, z: -60 }, { x: 44, z: -30 }, { x: -24.5, z: -58 },
  );
  // camp: commander of the quarantine camp + guards, two guards in the building lobby/security
  w.botSpawns.push({ x: -74, z: 74, kind: 'boss' }, { x: -70, z: 70, kind: 'guard' }, { x: -78, z: 78, kind: 'guard' }, { x: -26, z: -24, kind: 'guard' });
}

// ------------------------------------------------------------ ground: snowfield with wind-scoured gravel + snowy berm outside the fence
const ROADS = [[-4, -16, 4, 114], [-104, 40, 104, 48], [-50, -64, -44, 40], [34, -64, 40, 40], [-50, -64, 40, -58], [-60, -12, -36, 14], [-36, 6, -24, 14], [44, 36, 80, 40], [-92, -26, -50, -20]];
function ground(w, M) {
  const E = F_HALF + 4, S = 2, n = (E * 2) / S;
  const nz = createNoise2D(5151);
  const pos = [], col = [], uv = [], nor = [], idx = [];
  const c = new THREE.Color(), cs = new THREE.Color(), cG = new THREE.Color('#77756d'), cD = new THREE.Color('#57524a'), cS = new THREE.Color('#d6dce1'), cB = new THREE.Color('#a9b6c4');
  const on = w.props.on; let cover = 0;   // on: the vertex colours are the frozen ground only, the snow is a layer of its own (src/ash.js)
  const nearRoad = (x, z) => { let d = 99; for (const [a, b, e, f] of ROADS) d = Math.min(d, Math.max(a - x, x - e, b - z, z - f)); return d; };
  const tint = (x, z, snowBias) => {
    const n1 = nz(x * 0.02, z * 0.02), n2 = nz(x * 0.09 + 9, z * 0.09), n3 = nz(x * 0.31, z * 0.31 + 5);
    let s = 0.74 + n1 * 0.3 + n2 * 0.24 + n3 * 0.08 + snowBias;
    const dr = nearRoad(x, z);
    if (dr < 3) s -= 0.3 * (1 - clamp(dr / 3, 0, 1));                               // slush along the roads
    const db = Math.max(MB.x0 - x, x - MB.x1, MB.z0 - z, z - MB.z1);
    if (db < 5 && z > MB.z1) s -= 0.22 * (1 - clamp(db / 5, 0, 1));                 // trampled apron in front of the building
    c.copy(cG).lerp(cD, clamp(n2 * 0.8 + 0.2, 0, 0.7));
    cover = s; if (on) return c.multiplyScalar(1.25);
    cs.copy(cS).lerp(cB, clamp(0.35 - n1 * 0.8 + n3 * 0.25, 0, 0.75));              // blue-grey hollows
    return c.lerp(cs, clamp((s - 0.34) * 2.6, 0, 1));
  };
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = -E + i * S, z = -E + j * S;
    pos.push(x, 0, z); nor.push(0, 1, 0); uv.push(x / 8, -z / 8);
    const t = tint(x, z, Math.max(Math.abs(x), Math.abs(z)) > F_HALF - 6 ? 0.35 : 0);
    col.push(t.r, t.g, t.b);
  }
  const holes = [MB, RAMP, { x0: TUN.x0, x1: TUN.x1, z0: -E - 1, z1: TUN.z1 }];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const cx = -E + (i + 0.5) * S, cz = -E + (j + 0.5) * S;
    if (holes.some((h) => inR(h, cx, cz))) continue;
    const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, e = d + 1;
    idx.push(a, d, b, b, d, e);
  }
  const gmat = dressGround(w, M.ground), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const g = new THREE.Mesh(geo, gmat);
  g.receiveShadow = true;
  w.objects.add(g);
  // berm outside (hidden below the yard inside the fence)
  const G = 460, seg = 230;
  const bg = new THREE.PlaneGeometry(G, G, seg, seg);
  bg.rotateX(-PI / 2);
  const p = bg.attributes.position, bc = new Float32Array(p.count * 3), buv = bg.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), m = Math.max(Math.abs(x), Math.abs(z));
    const k = clamp((m - F_HALF - 5) / 12, 0, 1);
    p.setY(i, m < F_HALF + 3 ? -8 : Math.max(-0.3, (m - F_HALF - 5) * 0.3 + nz(x * 0.03, z * 0.03) * 2.5 * k));
    buv.setXY(i, x / 8, -z / 8);
    const t = tint(x, z, 0.5); t.multiplyScalar(1 - 0.42 * clamp((m - F_HALF - 14) / 26, 0, 1) * (0.75 + 0.35 * nz(x * 0.05 + 9, z * 0.05)));      // under the trees it is darker than the sky behind them
    bc[i * 3] = t.r; bc[i * 3 + 1] = t.g; bc[i * 3 + 2] = t.b;
  }
  bg.setAttribute('color', new THREE.BufferAttribute(bc, 3));
  bg.computeVertexNormals();
  const berm = new THREE.Mesh(bg, gmat);
  berm.receiveShadow = true;
  w.objects.add(berm);
  // ramp surface (sloped quad) + B1 / tunnel floors
  const rg = new THREE.BufferGeometry();
  const { x0, x1, z0, z1 } = RAMP;
  rg.setAttribute('position', new THREE.Float32BufferAttribute([x0, 0, z1, x1, 0, z1, x1, L_B1, z0, x0, L_B1, z0], 3));
  rg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 2.8, 0, 2.8], 2));
  rg.setIndex([0, 1, 2, 0, 2, 3]);
  rg.computeVertexNormals();
  const ramp = new THREE.Mesh(rg, M.ramp);
  ramp.receiveShadow = true;
  w.objects.add(ramp);
  for (let z = z0 + 1.5; z < z1 - 0.5; z += 1.6) {   // anti-slip grooves (visual)
    const y = facilityHeight((x0 + x1) / 2, z + 0.06) - 0.02;   // on the slope
    w.B(x0 + 0.4, y, z, x1 - 0.4, y + 0.03, z + 0.12, 'paint', { collide: false, color: '#c8a020' });
  }
  w.B(MB.x0, L_B1 - 0.1, MB.z0, MB.x1, L_B1, MB.z1, 'concreteDark', { collide: false, uvs: 0.18 });
  w.B(TUN.x0, L_B1 - 0.1, TUN.z0, TUN.x1, L_B1, TUN.z1, 'concreteDark', { collide: false });
  return (x, z) => { tint(x, z, 0); return cover; };
}

function roads(w, K, Dr) {
  const R = mulberry32(8123);
  const r = (x0, z0, x1, z1) => w.B(x0, 0, z0, x1, 0.03, z1, 'asphalt', { collide: false, uvs: 0.12 });
  for (const [a, b, c, d] of ROADS) r(a, b, c, d); r(-83.3, -27.86, -76.7, -25.99);      // … and up to the gate of the first store
  for (let z = -10; z < 114; z += 9) w.B(-0.12, 0.03, z, 0.12, 0.035, z + 4, 'paint', { collide: false, color: '#c8c090' });
  for (let x = -100; x < 104; x += 9) w.B(x, 0.03, 43.88, x + 4, 0.035, 44.12, 'paint', { collide: false, color: '#c8c090' });
  for (let x = -58; x < -38; x += 3) w.B(x, 0.03, -2, x + 0.12, 0.035, 4.5, 'paint', { collide: false, color: '#d8d8d0' });   // parking bays
  if (w.props.on) return;   // the ruts and the banks along the verges come from src/ash.js
  // packed snow on the roads: lens-shaped patches creep in from the verges, the wheel lanes stay dark
  for (const [a, b, c, d] of ROADS) {
    const alongZ = d - b > c - a, len = alongZ ? d - b : c - a, wid = alongZ ? c - a : d - b;
    for (let t = 0; t < len; t += 1.6 + R() * 2.2) {
      for (const side of [0, 1]) {
        if (R() < 0.25) continue;
        const l = 1.2 + R() * 2.6, dep = wid * (0.1 + R() * 0.22), u = t + R(), v = side ? wid + 0.2 - dep * 0.5 : dep * 0.5 - 0.2;
        if (alongZ) Dr.drift(a + v, 0.02, b + u, dep, l, 0.05 + R() * 0.03, 0); else Dr.drift(a + u, 0.02, b + v, l, dep, 0.05 + R() * 0.03, 0);
      }
      if (R() < 0.3) {   // crown of packed snow between the wheel tracks
        const l = 1 + R() * 2.5, m = wid / 2 + (R() - 0.5) * 0.5, u = t + R();
        if (alongZ) Dr.drift(a + m, 0.02, b + u, 0.3 + R() * 0.3, l, 0.045, 0); else Dr.drift(a + u, 0.02, b + m, l, 0.3 + R() * 0.3, 0.045, 0);
      }
    }
  }
}

// ------------------------------------------------------------ research building
const HOLE_1F = { x0: 28.4, x1: 32.5, z0: -46, z1: -39 };   // collapsed lab floor → walkable slab ramp down into the B1 freight bay
const HOLE_2F = { x0: 14.8, x1: 18, z0: -26.2, z1: -23 };   // collapsed rest-room floor → drop into the 1F cafeteria

function researchBuilding(w, K, M, rt, Dr) {
  const { x0, x1, z0, z1 } = MB;
  const R = K.R, NC = { collide: false };
  const S = (jp, sub, x, y, z, face, wd, style) => Dr.sign(jp, sub, x, y, z, face, wd, style);
  /** Dress one opening of an exterior wall: frame, sill with snow, broken glass or boards. out = ±1 (outside direction). */
  const opening = (axis, fixed, out, L, p) => {
    const a = p.at - p.w / 2, b = p.at + p.w / 2, f = fixed + out * 0.2, y0 = L + (p.y0 || 0), y1 = L + (p.y1 ?? 2.2);
    const P = (u0, ya, v0, u1, yb, v1, mat, o) => (axis === 'x' ? w.B(u0, ya, v0, u1, yb, v1, mat, o) : w.B(v0, ya, u0, v1, yb, u1, mat, o));
    const fr = { collide: false, color: '#2b3033' };
    if (p.raw) return;   // blast breach: ragged edge, no frame
    P(a - 0.06, y0, f - out * 0.12, a + 0.02, y1, f + out * 0.04, 'paint', fr);
    P(b - 0.02, y0, f - out * 0.12, b + 0.06, y1, f + out * 0.04, 'paint', fr);
    P(a - 0.06, y1 - 0.02, f - out * 0.12, b + 0.06, y1 + 0.08, f + out * 0.04, 'paint', fr);
    if (!(p.y0 > 0.3)) return;
    P(a - 0.12, y0 - 0.09, f - out * 0.02, b + 0.12, y0, f + out * 0.2, 'concreteDark', NC);
    P(a - 0.1, y0, f + out * 0.02, b + 0.1, y0 + 0.05, f + out * 0.19, 'snow', SNOW);
    if (p.board) {   // boarded up: solid (no way through, stops bullets like wood)
      P(a, y0, fixed - 0.06, b, y1, fixed + 0.06, 'wood', { visible: false });
      for (let i = 0; i < 4; i++) { const yy = y0 + (i + 0.1) * (y1 - y0) / 4; P(a - 0.14 + R() * 0.08, yy, f, b + 0.14 - R() * 0.08, yy + (y1 - y0) / 4 - 0.04, f + out * 0.05, 'wood', NC); }
      return;
    }
    const g = (u0, ya, u1, yb) => P(u0, ya, fixed - 0.012, u1, yb, fixed + 0.012, 'pane', NC);
    if (R() < 0.75) g(a, y1 - 0.14 - R() * 0.2, b, y1);
    if (R() < 0.6) g(a, y0, a + 0.12 + R() * 0.16, y0 + 0.2 + R() * 0.4);
    if (R() < 0.6) g(b - 0.12 - R() * 0.16, y0, b, y0 + 0.2 + R() * 0.4);
  };
  const outer = (L, ops, h = FH, dress = true) => {
    w.wall('x', z0, x0 - 0.2, x1 + 0.2, L, h, 0.4, 'concrete', ops.n || []);
    w.wall('x', z1, x0 - 0.2, x1 + 0.2, L, h, 0.4, 'concrete', ops.s || []);
    w.wall('z', x0, z0 + 0.2, z1 - 0.2, L, h, 0.4, 'concrete', ops.w || []);
    w.wall('z', x1, z0 + 0.2, z1 - 0.2, L, h, 0.4, 'concrete', ops.e || []);
    if (!dress) return; const lined = !w.props.on;   // on: the finishes of the rooms (src/maps/interior.js) take the place of the lining
    const n = w.windows?.length || 0;
    for (const [side, axis, fixed, out] of [['n', 'x', z0, -1], ['s', 'x', z1, 1], ['w', 'z', x0, -1], ['e', 'z', x1, 1]]) {
      for (const p of ops[side] || []) opening(axis, fixed, out, L, p);
      const a = axis === 'x' ? [x0 + 0.2, x1 - 0.2] : [z0 + 0.2, z1 - 0.2];   // painted lining on the inside face
      if (lined) w.wall(axis, fixed - out * 0.215, a[0], a[1], L, WH, 0.03, 'wallp', ops[side] || [], { collide: false, uvs: WUV, color: '#b6baaf' });
    }
    if (w.windows) w.windows.length = n;
  };
  // ---- slabs (1F floor = B1 ceiling, 2F, roof) with stairwell holes and the two collapses
  const wells = WELLS.map((W) => ({ x0: W.x0, x1: W.x1, z0: WN, z1: WS - 1.6 }));
  const H1 = [...wells, HOLE_1F], H2 = [...wells, HOLE_2F];
  for (const [L, mat, hs] of [[L_1F, 'tile', H1], [L_2F, 'tile', H2], [L_RF, 'asphalt', wells]]) for (const r of rectMinus(MB, hs)) K.slab(r, L, mat);
  const inner = { x0: x0 + 0.2, x1: x1 - 0.2, z0: z0 + 0.2, z1: z1 - 0.2 };
  if (!w.props.on) for (const [L, hs] of [[L_1F, H2], [L_2F, wells]]) for (const r of rectMinus(inner, hs)) w.B(r.x0, L + WH - 0.03, r.z0, r.x1, L + WH, r.z1, 'ceil', { collide: false, uvs: 1 / 2.4 });   // suspended ceilings
  // ---- stairwells (switchback, B1 → roof)
  for (const W of WELLS) {
    const west = W.x0 < 0, mx = (W.x0 + W.x1) / 2;
    for (const L of [L_B1, L_1F, L_2F]) {
      flight(w, W.a, WS - 1.6, -1, L, L);
      w.B(W.x0, L === L_B1 ? L : L + 1.85, WN, W.x1, L + 2.1, WN + 1.6, 'concrete');   // half landing (a slab above B1: head room for the flight below)
      flight(w, W.b, WN + 1.6, 1, L + 2.1, L === L_B1 ? L : L + 2.1);
      K.lamp(mx, L + WH, WS - 0.8, false, L === L_B1);
      K.light(mx, WS - 0.9, L);
      S(L === L_B1 ? 'B1' : L === L_1F ? '1F' : '2F', '階段 STAIRS', mx, L + 2.75, WS + 0.215, 's', 1.0, 'green');
      w.B(W.x0, L + 0.9, WN + 1.62, W.x0 + 0.05, L + 0.96, WS - 1.6, 'metal', NC);   // handrails (visual)
    }
    w.B(W.d0, L_B1, WN + 1.6, W.d1, L_RF + 1.1, WS - 1.6, 'paint', { color: '#5d625a' });            // divider between flights
    w.B(W.a - 0.7, L_RF, WS - 1.65, W.a + 0.7, L_RF + 1.0, WS - 1.55, 'paint', { color: '#c8a020' }); // roof rail
    w.shell(W.x0 - (west ? 0.3 : 0.1), WN - 0.1, W.x1 + (west ? 0.1 : 0.3), WS + 0.1, L_RF, 2.8, { t: 0.2, mat: 'concrete', roofMat: 'concreteDark', floor: false, ops: { s: [D(W.door, 1.2, 2.2)] } });
    w.B(W.x0 - 0.5, L_RF + 3.1, WN - 0.3, W.x1 + 0.5, L_RF + 3.22, WS + 0.3, 'snow', SNOW);
    S('屋上出口', 'ROOF ACCESS', mx, L_RF + 2.5, WS + 0.215, 's', 1.0, 'green');
  }

  // =========================== B1 (parking + utility)
  const B1 = L_B1, CM = 'concrete', cw = {};
  outer(B1, { s: [{ at: (RAMP.x0 + RAMP.x1) / 2, w: RAMP.x1 - RAMP.x0 - 0.4, y0: 0, y1: 3.4 }], n: [{ at: (TUN.x0 + TUN.x1) / 2, w: TUN.x1 - TUN.x0 - 0.4, y0: 0, y1: 3.4 }] }, FH, false);
  K.iw('x', -36, -36, -32.6, B1, [D(WELLS[0].door, 2.4)], cw, CM);
  K.iw('z', -32.7, -42.38, -36.1, B1, [], cw, CM);              // (north of it: the 検体保管庫's own wall + card door)
  K.iw('x', -42.28, -35.8, -32.8, B1, [], cw, CM);
  // specimen vault (locked, mid-tier keycard) — the storeroom behind the west stairwell, entered from the parking
  addLockedRoom(w, {
    id: 'fac_specimen', name: '検体保管庫', key: 'kc_fac_bio',
    x0: -36, z0: -52, x1: -32.7, z1: -42.28, y0: B1, h: WH, t: 0.2, walls: 'e', roof: false, floor: false, mat: CM,
    door: { side: 'e', at: -47, w: 1.2, h: 2.2, color: '#4a3f5c' },
    loot: [
      { type: 'safe', table: 'lk_fac_safe2', x: -35.4, z: -51.35 }, { type: 'safe', x: -35.4, z: -42.9, rot: PI },
      { type: 'computer', table: 'lk_server', x: -35.45, y: B1 + 0.9, z: -49.4, rot: PI / 2 }, { type: 'medcase', x: -35.45, y: B1 + 0.9, z: -46.2, rot: PI / 2 },
      { type: 'military', table: 'lk_military', x: -33.2, z: -44.4, rot: PI / 2 }, { type: 'weaponbox', table: 'lk_weapons', x: -33.15, z: -49.9, rot: PI / 2 },
      { type: 'filing', table: 'lk_server', x: -35.45, z: -44.7, rot: PI / 2 }, { type: 'medcase', x: -33.9, z: -42.8 },
    ],
    props: (ww) => {
K.as('fridge', 0, -33.95, B1, -51.35, 2.1, 2.0, 0.8, () => { for (const fx of [-34.5, -33.4]) { ww.C(fx, B1, -51.35, 1.0, 2.0, 0.8, 'paint', { color: '#e4e6e0' }); ww.C(fx + 0.36, B1 + 0.9, -50.93, 0.04, 0.5, 0.03, 'metal', NC); } });   // cold storage
      K.as('labbench', 1, -35.45, B1, -47.9, 0.7, 0.9, 4.8, () => ww.B(-35.8, B1, -50.3, -35.1, B1 + 0.9, -45.5, 'paint', { color: '#d0d3cc' }), { rep: true });                                 // sample bench
      for (const tz of [-48.4, -47.4]) { ww.C(-35.45, B1 + 0.9, tz, 0.36, 0.5, 0.36, 'tankGlow', NC); Dr.glow(-35.45, B1 + 1.2, tz, '#8f8a5a'); }   // sample jars
      ww.B(-35.8, B1 + 0.013, -51.8, -32.8, B1 + 0.024, -42.4, w.props.on ? 'vinyl' : 'lino', { collide: false, uvs: 0.25, ...(w.props.on ? { color: '#8f958c' } : {}) });
      ww.B(-32.82, B1 + 0.005, -47.9, -32.6, B1 + 0.012, -46.1, 'hazard', { collide: false, uvs: 1 });               // threshold
      K.lamp(-34.3, B1 + WH, -47, true); K.light(-34.3, -47, B1, WH - 0.02);
    },
  });
  S('検体保管庫', '要認証カード — BIOHAZARD', -32.585, B1 + 1.75, -44.6, 'e', 1.5, 'warn');
  // parking | generator room & storage: service hatch (crouch), corridor mouth, roll-up opening
  K.iw('z', 0, -51.8, -16.2, B1, [{ at: -43, w: 1.2, y0: 0, y1: 1.35 }, { at: -34, w: 3.8, y0: 0, y1: 3.0 }, { at: -22, w: 4, y0: 0, y1: 3.0 }], cw, CM);
  K.iw('x', -36, 0.1, 36, B1, [D(7, 1.6), { at: 22, w: 3.4, y0: 0, y1: 3.0 }, D(WELLS[1].door, 2.4)], cw, CM);
  K.iw('x', -32, 0.1, 36, B1, [D(9, 1.6), D(27, 1.4)], cw, CM);
  K.iw('z', 14, -51.8, -36.1, B1, [D(-41.5, 1.4)], cw, CM);                 // generator room ⇄ freight bay (second way in)
  K.iw('z', 32.7, -51.8, -36.1, B1, [D(-47, 1.2)], cw, CM);
  K.iw('x', -42.28, 32.8, 35.8, B1, [], cw, CM);
  K.iw('z', 18, -31.9, -16.2, B1, [D(-24, 1.4)], cw, CM);                   // storage ⇄ boiler room
  // parking: columns with hazard bands, bays, cars, overhead services
  for (const [cx, cz] of [[-20, -28], [-10, -28], [-20, -44], [-10, -44], [-30, -44], [-30, -28]]) {
    w.C(cx, B1, cz, 0.7, WH, 0.7, 'concrete');
    w.C(cx, B1 + 0.02, cz, 0.73, 1.0, 0.73, 'hazard', { collide: false, uvs: 1 });
  }
  for (let x = -31; x < -1; x += 3) { w.B(x, B1 + 0.005, -51.6, x + 0.12, B1 + 0.01, -46.5, 'paint', { collide: false, color: '#c8c090' }); }
  for (let x = -22; x < -1; x += 3) { w.B(x, B1 + 0.005, -21.5, x + 0.12, B1 + 0.01, -16.4, 'paint', { collide: false, color: '#c8c090' }); }
  K.car(-29.5, B1, -49, 'z'); K.car(-23.5, B1, -49, 'z'); K.car(-14.5, B1, -49, 'z', 'van'); K.car(-5.5, B1, -49, 'z'); K.car(-11.5, B1, -48.8, 'z', 'car', '#3c4144');
  K.car(-17.5, B1, -19, 'z'); K.car(-8.5, B1, -19, 'z', 'van');
  K.car(-28, B1, -32.6, 'x', 'car', '#24272a');                                       // burnt-out wreck across the lane
  Dr.rubble(-28, B1, -32.6, 2.6, 14, 0.14); w.B(-30.6, B1 + 0.004, -34.2, -25.4, B1 + 0.012, -31, 'paint', { collide: false, color: '#1b1b1c' });
  w.lootAt('jacket', -26.5, B1, -46.2, 0.4); w.lootAt('crate', -34.8, B1, -19.0, PI / 2); w.lootAt('toolbox', -1.2, B1, -50.9);
  w.lootAt('crate', -11.5, B1, -22.3, 0.1);
  for (const x of [-28, -16, -4]) for (const z of [-46, -24]) K.lamp(x, B1 + WH, z);
  K.lamp(-28, B1 + WH, -17.2, false, true); K.lamp(-1.2, B1 + WH, -34, true, true);
  for (const [lx, lz] of [[-28, -46], [-10, -40], [-22, -24], [-5, -20]]) K.light(lx, lz, B1, WH - 0.02);
  K.pipe('x', -35.6, -0.2, -30.3, B1 + 3.52, 0.09); K.pipe('x', -35.6, -0.2, -30.6, B1 + 3.5, 0.05, '#8a2a22'); K.pipe('x', -35.6, -0.2, -40.5, B1 + 3.5, 0.11, '#5a6a70');
  K.as('duct', 1, -15, B1 + 3.22, -34.1, 0.8, 0.5, 35, () => w.B(-15.4, B1 + 3.3, -51.6, -14.6, B1 + 3.72, -16.6, 'metal', NC), { rep: true });                 // ventilation duct
  for (const dz of [-46, -34, -22]) w.B(-15.6, B1 + 3.22, dz - 0.3, -14.4, B1 + 3.3, dz + 0.3, 'paint', { collide: false, color: '#2a2e30' });
  for (const [bx, bz] of [[-33, -17.4], [-23.3, -17.6]]) K.as('cone', 0, bx, B1, bz, 0.36, 0.55, 0.36, () => { Dr.cyl(bx, B1, bz, 0.16, 0.55, '#d05a18', 'y', 8); w.C(bx, B1, bz, 0.3, 0.55, 0.3, 'paint', { visible: false, noNav: true }); });   // traffic cones
  w.B(-31.8, B1 + 3.4, -16.9, -24.2, B1 + 3.8, -16.5, 'hazard', { collide: false, uvs: 1 });
  S('出口', '高さ制限 3.2m', -28, B1 + 3.05, -16.42 - 0.5, 'n', 2.4, 'green');
  S('B1 駐車場', 'PARKING', -0.12, B1 + 2.6, -29, 'w', 1.6, 'blue'); S('点検口', '発電機室', -0.12, B1 + 1.7, -43, 'w', 0.9, 'warn');
  w.C(-0.9, B1, -44.6, 1.1, 0.06, 0.9, 'metal', { collide: false });                  // the hatch grille, torn off
  S('発電機室', 'GENERATOR', 7, B1 + 2.6, -35.88, 's', 1.4, 'warn'); S('搬出口', 'FREIGHT', 22, B1 + 3.25, -35.88, 's', 1.6, 'blue');
  S('倉庫', 'STORAGE', 9, B1 + 2.6, -32.12, 'n', 1.2); S('ボイラー室', 'BOILER', 27, B1 + 2.6, -32.12, 'n', 1.4, 'warn');
  // generator room (power switch)
  for (const gx of [4, 10]) {
    K.as('genset', 0, gx, B1, -45.5, 4.05, 3.3, 2.45, () => { w.C(gx, B1, -45.5, 4, 2.2, 2.4, 'metal'); w.C(gx, B1, -45.5, 4.06, 0.3, 2.46, 'paint', { collide: false, color: '#2f3a30' });
    w.C(gx - 1.2, B1 + 0.9, -44.28, 1.0, 0.8, 0.05, 'paint', { collide: false, color: '#1c2022' }); w.C(gx - 1.45, B1 + 1.4, -44.24, 0.12, 0.08, 0.02, 'led', NC);
    w.C(gx, B1 + 2.2, -45.5, 0.5, 1.4, 0.5, 'rust'); }); w.B(gx - 0.25, B1 + 3.2, -51.8, gx + 0.25, B1 + 3.5, -45.5, 'rust', NC);
    w.B(gx - 2.2, B1 + 0.005, -47, gx + 2.2, B1 + 0.012, -46.8, 'hazard', { collide: false, uvs: 1 }); w.B(gx - 2.2, B1 + 0.005, -44.2, gx + 2.2, B1 + 0.012, -44, 'hazard', { collide: false, uvs: 1 });
  }
  for (let i = 0; i < 5; i++) K.drum(1 + (i % 3) * 0.7, B1, -38.2 - Math.floor(i / 3) * 0.7, i % 2 ? '#7a3a2a' : '#35506a');
  K.as('powerpanel', 3, 13.6, B1, -48.5, 0.5, 2.0, 1.6, () => { w.C(13.6, B1, -48.5, 0.5, 2.0, 1.6, 'paint', { color: '#59605a' }); for (const y of [0.6, 1.2]) w.C(13.33, B1 + y, -48.5, 0.02, 0.06, 1.2, 'led', NC); }, { rep: true });   // switchgear cabinet
  K.pipe('z', -51.6, -36.2, 0.5, B1 + 3.4, 0.08, '#8a6a2a'); K.pipe('x', 0.4, 13.8, -37, B1 + 3.45, 0.06);
  w.lootAt('toolbox', 12.9, B1, -38.0, PI / 2); w.lootAt('toolbox', 0.9, B1, -50.6, PI / 2);
  rt.addPowerSwitch(7, B1, -51.8);
  K.lamp(7, B1 + WH, -41); K.lamp(7, B1 + WH, -49, false, true); K.light(7, -41.5, B1, WH - 0.02);
  // freight bay (tunnel mouth) — the collapsed lab floor comes down here
  K.pallet(16.5, B1, -50, 1.0); K.pallet(16.5, B1, -47.8, 1.0); K.pallet(18.4, B1, -50, 0.6, 'paint'); K.pallet(18.4, B1, -47.8, 0);
  w.lootAt('crate', 16.5, B1 + 1.14, -50); w.lootAt('weaponbox', 26.6, B1, -37.2); w.lootAt('military', 16.2, B1, -39.8, PI / 2);
  w.lootAt('crate', 30.6, B1, -38.0, 0.2);
  K.lamp(23, B1 + WH, -48, true); K.lamp(23, B1 + WH, -40, true); K.light(21.5, -43.5, B1, WH - 0.02);
  for (let i = 0; i < 6; i++) w.B(20.6 + i * 0.95, B1 + 0.005, -51.6, 21.1 + i * 0.95, B1 + 0.012, -50.6, 'paint', { collide: false, color: '#c8a020' });
  w.B(19.9, B1 + 3.42, -51.75, 26.1, B1 + 3.78, -51.55, 'hazard', { collide: false, uvs: 1 });
  S('地下搬出トンネル', 'FREIGHT TUNNEL — 要電源', 23, B1 + 3.05, -51.74, 's', 2.6, 'warn');
  {
    // collapsed slab: 21 collision steps (0.2 m) under one tilted visual slab; curbs of broken concrete keep the nav grid out of the hole
    const H = HOLE_1F, n = 21, run = (H.z1 - H.z0) / n;
    for (let i = 0; i < n - 1; i++) w.B(H.x0 + 0.1, B1, H.z1 - (i + 1) * run, H.x1 - 0.1, -(i + 0.5) * 0.2, H.z1 - i * run, 'concreteDark');
    const len = Math.hypot(H.z1 - H.z0, FH), ang = Math.atan2(FH, H.z1 - H.z0);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(H.x1 - H.x0 - 0.1, 0.3, len + 0.3), w.M.concreteDark);
    slab.rotation.x = -ang; slab.position.set((H.x0 + H.x1) / 2, -FH / 2 - 0.15 / Math.cos(ang) + 0.04, (H.z0 + H.z1) / 2);
    slab.castShadow = slab.receiveShadow = true; w.objects.add(slab);
    const top = new THREE.Mesh(new THREE.BoxGeometry(H.x1 - H.x0 - 0.5, 0.02, len - 0.6), M.lino);
    top.rotation.x = -ang; top.position.set((H.x0 + H.x1) / 2 - 0.1, -FH / 2 + 0.06, (H.z0 + H.z1) / 2); top.receiveShadow = true; w.objects.add(top);
    for (const [a, b, c, d, h] of [[H.x0, H.z1 - 0.02, H.x0 + 1.5, H.z1 + 0.3, 0.34], [H.x0 + 1.5, H.z1 - 0.02, H.x1 - 1.1, H.z1 + 0.26, 0.36], [H.x1 - 1.1, H.z1 - 0.02, H.x1 + 0.1, H.z1 + 0.32, 0.33],
      [H.x0 - 0.3, H.z0 + 0.1, H.x0 + 0.02, H.z0 + 3.4, 0.36], [H.x0 - 0.26, H.z0 + 3.4, H.x0 + 0.02, H.z1 + 0.1, 0.34], [H.x0 - 0.3, H.z0 - 0.3, H.x1 + 0.1, H.z0 + 0.02, 0.35]]) w.B(a, 0, b, c, h, d, 'concreteDark');
    Dr.rubble(30.4, 0.3, -38.8, 1.8, 10, 0.16); Dr.rubble(28.2, 0.3, -42.5, 0.5, 8, 0.14); Dr.rubble(30.4, B1, -47.2, 2.2, 18, 0.2); Dr.rubble(27.6, B1, -43, 1.0, 10, 0.2);
    for (const rx of [28.9, 29.8, 31.0, 31.9]) Dr.cyl(rx, -0.25, H.z0 - 0.05, 0.015, 0.7 + R() * 0.5, '#5a3a2a', 'z', 5);   // rebar
    S('床崩落 注意', '足元注意', 30.4, 1.6, -36.115, 'n', 1.2, 'warn');
  }
  // pump room (east, behind the stairwell)
  K.as('pump', 0, 34.3, B1, -49.5, 2, 1.4, 1.6, () => w.C(34.3, B1, -49.5, 2, 1.4, 1.6, 'metal'), { rep: true }); w.lootAt('toolbox', 34.3, B1, -44.2);
  Dr.cyl(34.3, B1 + 1.4, -49.5, 0.14, 2.2, '#4a6a8a', 'y', 8); K.pipe('z', -51.6, -42.5, 35.5, B1 + 0.5, 0.1, '#4a6a8a');
  // storage (from the parking via the roll-up opening)
  K.rack(1.2, -30.6, 6, B1, 2.6); K.rack(1.2, -17.4, 8, B1, 2.6); K.rack(11.5, -17.4, 5, B1, 2.6, 1.0, '#6a5a3a');
  for (let x = 4; x <= 30; x += 8) K.lamp(x, B1 + WH, -34);
  K.light(12, -34, B1, WH - 0.02); K.light(28, -34, B1, WH - 0.02);
  w.lootAt('crate', 14.5, B1, -30.8); w.lootAt('medcase', 4.0, B1 + shelfY(w), -30.6); w.lootAt('crate', 15.8, B1, -19.4, 0.3);
  K.pallet(4.5, B1, -24.5, 0.9); K.pallet(13.5, B1, -26.5, 1.2, 'paint'); K.drum(16.8, B1, -27, '#35506a');
  K.lamp(9, B1 + WH, -24); K.light(8, -24, B1, WH - 0.02);
  w.B(-0.12, B1 + 3.0, -24, 0.12, B1 + 3.3, -20, 'metal', NC);                       // roll-up shutter housing
  // boiler room
  K.as('boiler', 0, 27, B1, -23, 4.8, 3.3, 3.2, () => {
    w.B(24.6, B1, -24.4, 29.4, B1 + 3.2, -21.6, 'metal', { visible: false }); if (w._ghost) return;
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 3.2, 20), M.tank);
    boiler.rotation.z = PI / 2; boiler.position.set(27, B1 + 1.7, -23); boiler.castShadow = boiler.receiveShadow = true; w.objects.add(boiler);
    for (const sx of [25.6, 28.4]) w.C(sx, B1, -23, 0.3, 0.5, 2.6, 'concreteDark', NC);
  });
  w.B(20, B1 + 3.2, -23.15, 34, B1 + 3.5, -22.85, 'rust', NC);
  K.pipe('x', 18.2, 35.8, -17, B1 + 3.3, 0.12, '#8a4a2a'); K.pipe('x', 18.2, 35.8, -17.4, B1 + 3.0, 0.07, '#4a6a8a'); K.pipe('y', 31, -23, 3.6, B1, 0.1, '#8a4a2a');
  K.as('ubox2', 0, 33.5, B1, -30.6, 3.6, 1.8, 0.9, () => { w.C(33.5, B1, -30.6, 3.6, 1.8, 0.9, 'paint', { color: '#5a6258' }); for (const gx of [32.4, 33.5, 34.6]) Dr.cyl(gx, B1 + 1.25, -30.13, 0.13, 0.03, '#d8d4c4', 'z', 10); }, { rep: true });   // control panel with gauges
  K.drum(19.2, B1, -17.6, '#7a3a2a'); K.drum(19.9, B1, -17.4, '#7a3a2a');
  w.lootAt('toolbox', 34.6, B1, -18.0, PI / 2);
  K.lamp(27, B1 + WH, -18, false, true); K.light(26, -27.5, B1, WH - 0.02);

  // =========================== 1F
  const F = L_1F, LAB = { color: '#c9cdc6' }, OFF = { color: '#bdb7a4' }, SEC = { color: '#9aa39a' };
  outer(F, {
    n: [WIN(-28), { at: -24.5, w: 3, y0: 0, y1: 2.7, raw: true }, WIN(-16, 2.2, 1.0, 2.4, { board: true }), D(14.5, 2.0, 2.3), WIN(24), WIN(29, 2.2, 1.0, 2.4, { board: true })],
    s: [WIN(-33), WIN(-23), WIN(-17, 2.2, 1.0, 2.4, { board: true }), WIN(-9), D(0, 3.2, 2.8), WIN(9), WIN(17), D(28, 4, 3.2), WIN(33, 2.2, 1.0, 2.4, { board: true })],
    w: [D(-33.5, 2.0, 2.3), WIN(-28), WIN(-20, 2.2, 1.0, 2.4, { board: true })],
    e: [D(-33.5, 2.0, 2.3), WIN(-28), WIN(-20)],
  });
  // corridor walls (server room front wall comes from addLockedRoom) — 2 m double doors on the nav grid's cell centres
  K.iw('x', -36, -36, -10, F, [D(WELLS[0].door, 2.4), D(-20.5, 2.0)]);
  K.iw('x', -36, 10, 36, F, [D(20.5, 2.0), D(WELLS[1].door, 2.4)]);
  K.iw('x', -32, -36, 36, F, [D(-27.5, 2.0), D(-13.5, 2.0), { at: 0, w: 9, y0: 0, y1: 3.0 }, D(13.5, 2.4), D(27.5, 2.0)]);
  K.iw('z', -32.7, -51.8, -36.1, F, [D(-47, 1.2)]);
  K.iw('x', -42.28, -35.8, -32.8, F);
  K.iw('z', -10, -51.8, -36.1, F, [], LAB);
  K.iw('z', 10, -51.8, -36.1, F, [], LAB);
  K.iw('z', 32.7, -51.8, -36.1, F, [D(-47, 1.2)]);
  K.iw('x', -42.28, 32.8, 35.8, F);
  K.iw('z', -20, -31.9, -16.2, F, [D(-27.5, 2.0)], SEC);
  K.iw('z', -6, -31.9, -16.2, F, [D(-22.5, 2.0)], OFF);
  K.iw('z', 6, -31.9, -16.2, F, [{ at: -24, w: 3, y0: 0, y1: 2.6 }, WIN(-18.5, 2.4, 1.0, 2.5)]);
  K.iw('z', 20, -31.9, -16.2, F, [D(-19.5, 2.0)]);
  // fire-door frames break the 72 m corridor into three bays (openings staggered north / south)
  K.iw('z', -17, -35.9, -32.1, F, [D(-34.5, 2.0, 2.4)], { color: '#8f9a92' });
  K.iw('z', 17, -35.9, -32.1, F, [D(-33.5, 2.0, 2.4)], { color: '#8f9a92' });
  w.B(-16.86, F, -33.4, -16.8, F + 2.3, -32.3, 'paint', { collide: false, color: '#7a2a22' }); w.B(16.8, F, -35.7, 16.86, F + 2.3, -34.6, 'paint', { collide: false, color: '#7a2a22' });
  for (let x = -30; x <= 30; x += 6) K.lamp(x, F + WH, -34);
  for (const lx of [-27, -8, 8, 27]) K.light(lx, -34, F);
  S('警備室', 'SECURITY', -27.5, F + 2.6, -32.115, 'n'); S('事務室', 'OFFICE', -13.5, F + 2.6, -32.115, 'n'); S('食堂', 'CAFETERIA', 13.5, F + 2.6, -32.115, 'n'); S('機材庫', 'EQUIPMENT', 27.5, F + 2.6, -32.115, 'n');
  S('第一実験室', 'LAB A — 化学', -20.5, F + 2.6, -35.885, 's', 1.4); S('サーバー室', '要認証カード', 0, F + 2.6, -35.885, 's', 1.4, 'blue'); S('除染室', '第二実験室 LAB B — 生物', 20.5, F + 2.6, -35.885, 's', 1.6, 'warn');
  S('非常口', 'EXIT', -35.765, F + 2.6, -33.5, 'e', 1.0, 'green'); S('非常口', 'EXIT', 35.765, F + 2.6, -33.5, 'w', 1.0, 'green');
  S('受付', 'RECEPTION', 0, F + 3.4, -31.885, 's', 2.0, 'dark');
  // corridor clutter: gurney, cabinets, a barricade of desks (cover, leaves a lane on the other side)
  w.C(-25, F, -32.7, 1.9, 0.8, 0.7, 'paint', { color: '#c9ccc6' }); w.C(-25, F + 0.8, -32.7, 1.9, 0.08, 0.7, 'paint', { collide: false, color: '#5d7a86' });
  w.C(-7.5, F, -35.4, 1.0, 1.3, 0.6, 'paint', { color: '#6a7068' }); w.C(9, F, -35.35, 2.2, 1.05, 0.7, 'wood'); w.C(24.5, F, -32.6, 1.6, 1.0, 0.7, 'paint', { color: '#59605a' });
  K.chair(-11, F, -35.2, 0, true); K.chair(12.5, F, -33, 0, true); K.papers(-16, -35.6, 16, -32.4, F, 26); K.shards(-35.6, -35, -33, -32.4, F, 10); K.shards(33, -35, 35.6, -32.4, F, 10);
  Dr.drift(-35.2, F, -33.5, 1.3, 1.6, 0.22); Dr.drift(35.2, F, -33.5, 1.3, 1.6, 0.22);
  // security office
  K.floor(-35.8, -31.9, -20.1, -16.2, F, 'lino');
  K.locker(-31, F, -31.55, 10, false, '#4a5a4a');
  K.desk(-28, F, -20.2); K.desk(-25.6, F, -20.2, false, 1); K.chair(-28, F, -21.2, 0); K.chair(-25.2, F, -21.6, 0, true);
  w.C(-26.8, F + 1.1, -16.5, 3.4, 1.1, 0.14, 'paint', { color: '#1d2022', collide: false });   // monitor wall
  for (let i = 0; i < 4; i++) w.C(-28 + i * 0.8, F + 1.25, -16.58, 0.68, 0.42, 0.012, i === 1 ? 'screen' : 'paint', { color: '#0a0c0e', collide: false });
  for (let i = 0; i < 4; i++) w.C(-28 + i * 0.8, F + 1.72, -16.58, 0.68, 0.42, 0.012, i === 2 ? 'screen' : 'paint', { color: '#0a0c0e', collide: false });
  w.C(-34.3, F, -22.5, 2.6, 2.2, 0.06, 'fence', { noBullet: true, uvs: 0.5 }); w.C(-33.05, F, -24.3, 0.06, 2.2, 3.6, 'fence', { noBullet: true, uvs: 0.5 });   // armoury cage (open to the south)
  K.as('shelf', 1, -35.5, F, -24, 0.4, 1.9, 2.6, () => w.C(-35.5, F, -24, 0.3, 1.9, 2.6, 'paint', { color: '#3a4238' }), { rep: true });
  w.lootAt('computer', -28.4, F + 0.75, -20.3); w.lootAt('weaponbox', -34.4, F, -24.3, PI / 2); w.lootAt('military', -35.0, F, -19.4, PI / 2);
  w.lootAt('jacket', -22.2, F, -30.4, 0.5); w.lootAt('filing', -24.0, F, -31.55);
  K.lamp(-28, F + WH, -24); K.light(-28, -24, F); K.papers(-33, -30, -21, -18, F, 8);
  // offices
  K.floor(-19.9, -31.9, -6.1, -16.2, F, 'carpet', 0.5);
  for (const [dx, dz, m] of [[-16, -28, 1], [-10, -28, 0], [-16, -21, 0], [-10, -21, 1]]) { K.desk(dx, F, dz, false, m); K.chair(dx + 0.2, F, dz + 1.0, PI, dz === -21 && dx === -16); }
  K.as('partition', 1, -13, F, -24.6, 0.08, 1.45, 4.6, () => w.C(-13, F, -24.6, 0.08, 1.45, 4.6, 'paint', { color: '#7d8a94' }), { rep: true });                          // cubicle screen
  K.locker(-12.6, F, -16.6, 5, false, '#8a8f88', 1.3); K.as('locker', 0, -8.2, F, -30.9, 1.0, 1.9, 0.5, () => w.C(-8.2, F, -30.9, 1.0, 1.9, 0.5, 'paint', { color: '#6e7468' }), { tint: '#8d9088' });
  w.lootAt('computer', -16.3, F + 0.75, -28.1); w.lootAt('computer', -10.3, F + 0.75, -21.1);
  w.lootAt('filing', -19.55, F, -24.5, PI / 2); w.lootAt('filing', -6.5, F, -29.4, -PI / 2); w.lootAt('jacket', -8.2, F, -17.2, 1.2);
  K.lamp(-13, F + WH, -24); K.light(-14.5, -23, F); K.papers(-19, -31, -7, -17, F, 22);
  Dr.drift(-9, F, -17.2, 1.8, 0.9, 0.2);
  // lobby
  K.as('counter', 0, 0, F, -26, 5, 1.1, 0.85, () => { w.C(0, F, -26, 5, 1.05, 0.8, 'wood'); w.C(0, F + 1.05, -26, 5.2, 0.06, 1.0, 'paint', { color: '#2c2f30', collide: false });
  w.C(0, F, -25.55, 5.04, 0.9, 0.06, 'paint', { collide: false, color: '#3a5a78' }); }, { rep: true, tint: '#8a7258' });
  for (const px of [-4, 4]) { w.C(px, F, -20, 0.6, WH, 0.6, 'concrete'); w.C(px, F, -20, 0.64, 1.2, 0.64, 'paint', { collide: false, color: '#8c9890' }); }
  for (const bx of [-4.6, 4.6]) K.as('bench', 0, bx, F, -17.6, 2.2, 0.45, 0.6, () => w.C(bx, F, -17.6, 2.2, 0.45, 0.6, 'paint', { color: '#5a4a3a' }));
  for (const sx of [-2.6, 2.6]) K.as('gatepost', 0, sx, F, -22.6, 0.3, 1.05, 1.45, () => { w.C(sx, F, -22.6, 0.25, 1.0, 1.4, 'paint', { color: '#70767a' }); w.C(sx, F + 1.0, -22.6, 0.3, 0.05, 1.45, 'paint', { collide: false, color: '#2a2e30' }); });   // security gates
  K.as('gatepost', 0, 0, F, -22.6, 0.3, 1.05, 1.45, () => w.C(0, F, -22.6, 0.25, 1.0, 1.4, 'paint', { color: '#70767a' }));
  K.as('vending', 1, -5.48, F, -29.5, 0.8, 1.9, 0.95, () => { w.C(-5.48, F, -29.5, 0.8, 1.9, 0.9, 'paint', { color: '#2e4a6a' }); w.C(-5.06, F + 0.7, -29.5, 0.02, 1.0, 0.7, 'paint', { collide: false, color: '#10161c' }); });        // vending machine
  K.as('deadplant', 0, 5.2, F, -30.8, 0.8, 1.35, 0.7, () => { w.C(5.2, F, -30.8, 0.7, 0.5, 0.7, 'paint', { color: '#6a5a48' }); Dr.cyl(5.2, F + 0.5, -30.8, 0.03, 0.9, '#4a3a2a', 'y', 5); });                                             // dead plant
  for (const gx of [-1.5, 1.5]) w.B(gx - 0.03, F + 2.3, -16.05, gx + 0.03, F + 2.8, -15.95, 'paint', { collide: false, color: '#2b3033' });
  w.B(-1.6, F + 2.3, -16.03, 1.6, F + 2.8, -15.97, 'pane', NC);
  K.shards(-2.2, -18.4, 2.2, -16.4, F, 16); Dr.drift(0.4, F, -17.3, 2.2, 1.5, 0.22); Dr.drift(-1.2, F, -16.3, 1.4, 0.8, 0.16);
  w.lootAt('jacket', 1.2, F + 1.11, -26.1, 0.3); w.lootAt('filing', -1.8, F, -27.95, PI);
  K.lamp(0, F + WH, -24); K.lamp(0, F + WH, -19); K.light(0, -22, F); K.light(0, -29, F);
  // cafeteria (the floor of the rest room above has come down on the tables)
  K.floor(6.1, -31.9, 19.9, -16.2, F, 'lino');
  for (const tx of [9.5, 13.5, 17]) for (const tz of [-27.5, -21]) {
    if (tx === 17 && tz === -27.5) { w.look('longtable', () => { w.C(tx, F, tz, 2.0, 0.34, 1.0, 'wood', { noNav: true }); w.C(tx + 0.3, F + 0.34, tz - 0.2, 2.0, 0.05, 1.0, 'wood', NC); }, (place) => place('longtable', tx, F + 0.40, tz - 0.3, 0.1, { rx: PI / 2 - 0.12, s: [1.1, 1, 1.5] })); continue; }   // collapsed table
    K.as('longtable', 0, tx, F, tz, 2.0, 0.75, 1.0, () => { w.C(tx, F, tz, 2.0, 0.75, 1.0, 'wood', { visible: false }); w.C(tx, F + 0.69, tz, 2.0, 0.06, 1.0, 'wood', NC);
    for (const sx of [-0.8, 0.8]) w.C(tx + sx, F, tz, 0.08, 0.69, 0.8, 'metal', NC); });
    K.chair(tx - 0.5, F, tz + 0.95, PI, R() < 0.25); if (R() < 0.7) K.chair(tx + 0.5, F, tz - 0.95, 0);
  }
  K.as('counter', 3, 19.3, F, -24, 0.95, 1.05, 6, () => { w.C(19.3, F, -24, 0.9, 1.0, 6, 'paint', { color: '#8a8f88' }); w.C(19.3, F + 1.0, -24, 1.0, 0.05, 6.1, 'paint', { collide: false, color: '#c4c8c2' }); }, { rep: true, tint: '#aeb2ac' });
  for (const tz of [-26.2, -25, -22]) w.C(19.3, F + 1.05, tz, 0.42, w.props.on ? 0.018 : 0.06, 0.32, 'paint', { collide: false, color: w.props.on ? '#7d8a80' : '#b08a4a' });   // trays
  for (const [vx, vc] of [[7.0, '#8a2a22'], [8.0, '#d0d2cc']]) K.as(vx < 7.5 || !w.props.has('fridge') ? 'vending' : 'vending_b', 0, vx, F, -31.4, 0.95, 1.9, 0.75, () => w.C(vx, F, -31.4, 0.9, 1.9, 0.7, 'paint', { color: vc }));   // vending machines
  w.look('slabfall', () => { w.B(15.2, F, -25.8, 17.6, F + 0.5, -23.4, 'concreteDark'); w.B(15.7, F + 0.5, -25.3, 17.1, F + 1.0, -23.9, 'concreteDark'); }, (put) => put('slabfall', 16.3, F, -24.6, 0));   // the bay of the rest room that fell
  Dr.rubble(16.4, w.props.has('slabfall') ? F : F + 0.5, -24.6, 1.5, 20, 0.2); Dr.rubble(16.4, F, -24.6, 2.4, 16, 0.16);
  w.lootAt('jacket', 13.5, F + 0.75, -21, 2.0); w.lootAt('crate', 8.2, F, -17.2); w.lootAt('crate', 18.8, F, -17.4, 0.4);
  K.as('fridge', 3, 19.48, F, -21.5, 0.72, 1.85, 0.8, () => w.C(19.48, F, -21.5, 0.72, 1.85, 0.8, 'paint', { color: '#d4d6d0' }));
  if (w.props.on) for (const [n, x, y, z, yaw] of [['cookset', 19.3, 1.05, -23.5, -PI / 2], ['cookset', 19.25, 1.05, -26.6, -PI / 2 + 0.2], ['bedroll', 6.75, 0, -20.4, 0.08], ['bedroll', 6.75, 0, -22.6, -0.05], ['duffel', 6.5, 0, -21.5, PI / 2], ['waterpack', 6.5, 0, -23.9, PI / 2], ['trashbag', 9.0, 0, -31.45, 0.4], ['trashbag', 9.6, 0, -31.5, 2.0]]) if (w.props.has(n)) w.props.add(n, x, F + y, z, yaw);   // the last people of the station slept and cooked here
  K.lamp(13, F + WH, -24); K.light(11, -24.5, F); S('配膳口', 'KITCHEN', 19.88, F + 2.5, -24, 'w', 1.2);
  // equipment storage + loading dock
  K.rack(21, -30.6, 5.4, F, 2.6); K.rack(30.6, -30.6, 4.8, F, 2.6);
  K.pallet(31.5, F, -22.5, 1.1); K.pallet(33, F, -23.6, 0.5, 'paint'); K.drum(21.2, F, -22.8, '#35506a'); K.drum(21.3, F, -23.6, '#35506a');
  w.B(26, F + 2.75, -16.1, 30, F + 3.2, -15.9, 'metal', NC); w.B(26, F + 0.005, -17.6, 30, F + 0.02, -16.3, 'hazard', { collide: false, uvs: 1 });   // half-raised roll-up door
  w.lootAt('crate', 22.4, F, -18.0); w.lootAt('crate', 23.7, F, -18.2, 0.2); w.lootAt('toolbox', 23.5, F + shelfY(w), -30.6);
  w.lootAt('crate', 34.6, F, -20.0, PI / 2); w.lootAt('toolbox', 34.9, F, -26.5, PI / 2);
  K.lamp(28, F + WH, -24); K.light(28, -25, F); Dr.drift(28, F, -16.9, 2.0, 1.0, 0.2);
  // lab A (chemistry) — the north wall is breached: snow and rubble spill in from the yard
  K.floor(-32.6, -51.8, -10.1, -36.1, F, 'lino');
  K.bench(-26, F, -44, 6, 1.4); K.bench(-17, F, -44, 6, 1.4); K.bench(-17.5, F, -51.2, 7, 1.0);
  K.labware(-26, F + 0.91, -44, 6, 1.4, 9); K.labware(-17, F + 0.91, -44, 6, 1.4, 6); K.labware(-17.5, F + 0.91, -51.2, 7, 1.0, 4);
  for (const bx of [-26, -17]) w.look('reagents', () => { w.C(bx, F + 0.91, -44, 5.4, 0.5, 0.12, 'paint', { collide: false, color: '#8a9088' }); w.C(bx, F + 1.41, -44, 5.4, 0.04, 0.4, 'paint', { collide: false, color: '#c9ccc6' }); }, (place) => { for (const t of [-2.05, -0.68, 0.69, 2.06]) if (!onBench(bx + t, -44, 0.95)) place('reagents', bx + t, F + 0.905, -44, t > 0 ? 0 : PI, {}); });   // reagent shelf
  K.as('fumehood', 0, -30.6, F, -51.1, 1.6, 2.4, 1.1, () => { w.C(-30.6, F, -51.1, 1.6, 2.4, 1.1, 'paint', { color: '#bfc3bc' }); w.C(-30.6, F + 1.0, -50.53, 1.3, 0.9, 0.02, 'pane', NC); });   // fume hood
  for (const gz of [-37.2, -37.9, -38.6]) K.as('gasbottle', 1, -32.2, F, gz, 0.26, 1.5, 0.26, () => Dr.cyl(-32.2, F, gz, 0.13, 1.45, gz === -37.9 ? '#b8862a' : '#5a6a70', 'y', 10), { tint: gz === -37.9 ? '#c79a45' : '#8b979c' });
  w.B(-32.45, F, -38.85, -31.95, F + 1.5, -36.95, 'metal', { visible: false });
  w.B(-26, F, -51.7, -23, F + 0.26, -50.2, 'concreteDark', { noNav: true }); w.B(-25.4, F, -53.4, -23.4, F + 0.22, -52.2, 'concreteDark', { noNav: true });
  Dr.rubble(-24.5, F + 0.2, -51.4, 1.8, 26, 0.22); Dr.rubble(-24.5, F, -49.6, 2.2, 14, 0.15); Dr.drift(-24.6, F + 0.1, -51.2, 2.2, 2.4, 0.35); Dr.drift(-23, F, -49, 1.6, 1.4, 0.2); Dr.drift(-28, F, -51.2, 1.4, 0.8, 0.25);
  K.chair(-22, F, -42.6, PI, true); K.chair(-27, F, -45.2, 0); K.papers(-31, -50, -11, -37, F, 14); K.shards(-30, -51.6, -12, -50.4, F, 12);
  w.lootAt('medcase', -27.5, F + 0.91, -44); w.lootAt('medcase', -15.5, F + 0.91, -44.1); w.lootAt('computer', -18.0, F + 0.91, -51.3, PI);
  w.lootAt('toolbox', -15.2, F + 0.91, -51.2); w.lootAt('crate', -11.2, F, -37.4);
  K.lamp(-26, F + WH, -40); K.lamp(-17, F + WH, -40); K.lamp(-21, F + WH, -48); K.light(-26.5, -41, F); K.light(-15, -47.5, F);
  S('薬品庫', '危険物 取扱注意', -32.58, F + 2.0, -38, 'e', 1.2, 'red');
  // lab B (biology) behind the decontamination lock
  K.floor(10.1, -51.8, 32.6, -36.1, F, 'lino');
  K.iw('z', 18.5, -39.5, -36.1, F, [], LAB); K.iw('z', 22.5, -39.5, -36.1, F, [], LAB); K.iw('x', -39.5, 18.4, 22.6, F, [D(20.5, 2.0)], LAB);
  w.B(18.6, F + 0.013, -39.4, 22.4, F + 0.024, -36.1, 'hazard', { collide: false, uvs: 0.5 });
  w.B(19.3, F + 0.02, -38.8, 21.7, F + 0.03, -36.7, 'metal', { collide: false, uvs: 2 });       // drain grating
  for (const sx of [19.2, 21.8]) { K.pipe('z', -39.3, -36.2, sx, F + 2.5, 0.04, '#b8bcb8'); for (const sz of [-38.4, -37.2]) { Dr.cyl(sx, F + 2.32, sz, 0.02, 0.18, '#b8bcb8', 'y', 6); Dr.cyl(sx, F + 2.28, sz, 0.09, 0.04, '#d0d4d0', 'y', 8); } }
  S('除染シャワー', '入室前に必ず洗浄', 20.5, F + 2.55, -39.385, 's', 1.5, 'warn');
  K.bench(16, F, -44, 6, 1.4); K.bench(25, F, -44, 5.4, 1.4); K.labware(16, F + 0.91, -44, 6, 1.4, 8); K.labware(25, F + 0.91, -44, 5.4, 1.4, 5);
  K.as('fridge', 0, 20.8, F, -51.25, 3.5, 2.0, 0.9, () => { for (const fx of [19.6, 20.8, 22.0]) { w.C(fx, F, -51.25, 1.1, 2.0, 0.9, 'paint', { color: '#e4e6e0' }); w.C(fx + 0.4, F + 0.9, -50.78, 0.04, 0.5, 0.03, 'metal', NC); } }, { rep: true });   // cold storage
  for (const [tx, st] of [[26.2, 1], [27.6, 1], [29, 0]]) {   // specimen tanks (the last one is smashed)
    const tk = (fn) => K.as(st ? 'spectank' : 'spectank_b', 0, tx, F, -50.9, 1.0, st ? 2.32 : 0.86, 1.0, fn);
    tk(() => { Dr.cyl(tx, F, -50.9, 0.5, 0.35, '#3a4046', 'y', 12); w.C(tx, F, -50.9, 0.9, st ? 2.3 : 0.4, 0.9, 'metal', { visible: false }); if (st) { w.C(tx, F + 0.35, -50.9, 0.72, 1.7, 0.72, 'tankGlow', NC); Dr.cyl(tx, F + 2.05, -50.9, 0.5, 0.25, '#3a4046', 'y', 12); } });
    if (st) { Dr.glow(tx, F + 1.2, -50.9, '#8f8a5a'); if (w.props.on) { const M = new THREE.Mesh(new THREE.CylinderGeometry(0.394, 0.394, 1.55, 30, 1, true), (w.M.murk ||= new THREE.MeshStandardMaterial({ color: '#3a3620', roughness: 0.16 }))); M.position.set(tx, F + 1.215, -50.9); M.receiveShadow = true; w.objects.add(M); } }   // preserving fluid gone brown: the blue-green of the game belongs to the inspection tape
    else { K.shards(28.2, -50.6, 29.8, -49.4, F, 12); w.C(tx, F + 0.35, -50.9, 0.72, 0.3, 0.72, 'pane', NC); }
  }
  K.as('fumehood', 1, 10.58, F, -41, 0.9, 2.1, 1.4, () => { w.C(10.58, F, -41, 0.9, 2.1, 1.4, 'paint', { color: '#cfd2cc' }); w.C(11.05, F + 1.0, -41, 0.02, 0.8, 1.2, 'pane', NC); });   // biosafety cabinet
  K.chair(15, F, -42.8, PI); K.chair(24, F, -45.3, 0, true); K.papers(11, -50, 27, -40, F, 12);
  Dr.drift(24.4, F, -51.2, 1.6, 0.7, 0.2); Dr.drift(14.5, F, -51.3, 1.3, 0.9, 0.2);
  w.lootAt('medcase', 17.5, F + 0.91, -44); w.lootAt('computer', 26.0, F + 0.91, -44.2); w.lootAt('medcase', 11.0, F, -47.0, PI / 2);
  w.lootAt('crate', 11.2, F, -37.4);
  K.lamp(16, F + WH, -40); K.lamp(25, F + WH, -40); K.lamp(21, F + WH, -48); K.light(15, -42, F); K.light(23.5, -48, F); K.light(20.5, -37.8, F);
  // storerooms north of the stairwells
  w.lootAt('crate', -34.3, F, -50.8); w.lootAt('toolbox', -35.3, F, -45.0, PI / 2);
  w.lootAt('crate', 34.3, F, -50.8); w.lootAt('military', 35.2, F, -45.4, PI / 2);
  K.light(-34.3, -47, F); K.light(34.3, -47, F);
  // server room (locked, keycard) — racks + loot through doors.js
  addLockedRoom(w, {
    id: 'fac_server', name: 'サーバー室', key: 'kc_fac_srv',
    x0: -10, z0: -52, x1: 10, z1: -36, y0: F, h: WH, t: 0.2, walls: 's', roof: false, floor: false, mat: 'wallp',
    door: { side: 's', at: 0, w: 1.3, h: 2.2, color: '#3b4a5c' },
    loot: [
      { type: 'computer', table: 'lk_server', x: -0.4, z: -48.3 }, { type: 'computer', table: 'lk_server', x: 0.4, z: -44.8 },
      { type: 'computer', x: -5.5, y: F + 0.75, z: -38.0, rot: PI }, { type: 'computer', x: 5.5, y: F + 0.75, z: -38.0, rot: PI },
      { type: 'safe', table: 'lk_fac_safe1', x: 9.0, z: -51.2 }, { type: 'filing', x: -9.4, z: -50.6, rot: PI / 2 },
      { type: 'military', table: 'lk_military', x: -9.1, z: -38.6, rot: PI / 2 },
    ],
    props: (ww) => {
      for (const z of [-48, -44.5, -41]) for (const [a, b] of [[-8.5, -1.2], [1.2, 8.5]]) {
        K.as('rack42', 0, (a + b) / 2, F, z, b - a, 2.1, 1.0, () => { ww.B(a, F, z - 0.5, b, F + 2.1, z + 0.5, 'paint', { color: '#26292c' });
        for (const y of [0.5, 1.0, 1.5]) ww.B(a + 0.1, F + y, z + 0.5, b - 0.1, F + y + 0.04, z + 0.515, 'led', { collide: false }); }, { rep: true });
        ww.B(a, F + 2.1, z - 0.3, b, F + 2.2, z + 0.3, 'metal', { collide: false });
      }
      for (const cx of [-9.3, 9.3]) K.as('floorac', cx < 0 ? 1 : 3, cx, F, -45.75, 0.8, 2.0, 2.5, () => ww.B(cx - 0.4, F, -47, cx + 0.4, F + 2.0, -44.5, 'paint', { color: '#c9ccc6' }), { rep: true });   // CRAC units
      K.as('cabletray', 0, 0, F + 3.0, -51.3, 19.2, 0.15, 0.6, () => ww.B(-9.6, F + 3.0, -51.6, 9.6, F + 3.12, -51.0, 'metal', { collide: false }), { rep: true }); K.as('cabletray', 1, 0, F + 3.0, -44.3, 0.6, 0.15, 14.6, () => ww.B(-0.3, F + 3.0, -51.6, 0.3, F + 3.12, -37, 'metal', { collide: false }), { rep: true });   // cable trays
      if (!w.props.on) ww.B(-9.8, F + 0.013, -51.8, 9.8, F + 0.024, -36.1, 'carpet', { collide: false, uvs: 0.5 });
      K.desk(-5, F, -38, false, -1); K.desk(5, F, -38, false, -1);
      for (const x of [-6, 0, 6]) K.lamp(x, F + WH, -46);
      K.light(-5, -42.8, F); K.light(5, -46.2, F);
    },
  });

  // =========================== 2F
  const S2 = L_2F;
  outer(S2, {
    n: [WIN(-28, 2.2, 1.0, 2.4, { board: true }), WIN(-22), WIN(-16, 2.2, 1.0, 2.4, { board: true }), WIN(-5), WIN(5), WIN(16), WIN(22), WIN(28)],
    s: [WIN(-33), WIN(-27), WIN(-21, 2.2, 1.0, 2.4, { board: true }), WIN(-15), WIN(-9), WIN(0, 4), WIN(9), WIN(17), WIN(24, 2.2, 1.0, 2.4, { board: true }), WIN(31)],
    w: [WIN(-34, 1.6), WIN(-28), WIN(-20)],
    e: [D(-33.8, 1.3, 2.2), WIN(-20)],                       // corridor end: door onto the fire escape
  });
  K.iw('x', -36, -36, -32.6, S2, [D(WELLS[0].door, 2.4)]);
  K.iw('x', -36, 10, 36, S2, [D(20, 1.6), D(WELLS[1].door, 2.4)]);   // (−10..10: the 所長室's front wall comes from addLockedRoom)
  K.iw('x', -32, -36, 36, S2, [D(-20, 1.4), D(-10, 1.4), D(0, 1.4), D(13, 1.4), D(28, 1.4)]);
  K.iw('z', -32.7, -51.8, -36.1, S2, [D(-47, 1.2)]);
  K.iw('x', -42.28, -35.8, -32.8, S2);
  K.iw('z', -10, -51.8, -36.1, S2, [], OFF);
  K.iw('z', 10, -51.8, -36.1, S2, [], LAB);
  K.iw('z', 32.7, -51.8, -36.1, S2, [D(-47, 1.2)]);
  K.iw('x', -42.28, 32.8, 35.8, S2);
  K.iw('z', -6, -31.9, -16.2, S2, [D(-24, 1.4)], OFF);      // open-plan office ⇄ conference
  K.iw('z', 6, -31.9, -16.2, S2, [D(-28, 1.3)], OFF);       // conference ⇄ rest room
  K.iw('z', 20, -31.9, -16.2, S2, [D(-20, 1.3)]);           // rest room ⇄ comms
  K.iw('z', -17, -35.9, -32.1, S2, [D(-34, 2.4, 2.4)], { color: '#8f9a92' });
  K.iw('z', 17, -35.9, -32.1, S2, [D(-34, 2.4, 2.4)], { color: '#8f9a92' });
  for (let x = -30; x <= 30; x += 6) K.lamp(x, S2 + WH, -34);
  for (const lx of [-26, -5, 12, 29]) K.light(lx, -34, S2);
  S('資料室', '施錠 — 要鍵', -22, S2 + 2.6, -35.885, 's', 1.2, 'blue'); S('所長室', 'DIRECTOR — 要認証カード', 3.4, S2 + 1.9, -35.885, 's', 1.5, 'red'); S('医務室', 'INFIRMARY', 20, S2 + 2.6, -35.885, 's', 1.2, 'green');
  S('執務室', 'OFFICE', -20, S2 + 2.6, -32.115, 'n'); S('執務室', 'OFFICE', -10, S2 + 2.6, -32.115, 'n'); S('会議室', 'CONFERENCE', 0, S2 + 2.6, -32.115, 'n');
  S('仮眠室', '床崩落 注意', 13, S2 + 2.6, -32.115, 'n', 1.2, 'warn'); S('通信室', 'COMMS', 28, S2 + 2.6, -32.115, 'n');
  S('非常階段', 'FIRE ESCAPE — 屋上・地上', 35.765, S2 + 2.55, -33.8, 'w', 1.4, 'green');
  K.as('cabinet', 0, -27, S2, -35.45, 1.2, 1.0, 0.6, () => w.C(-27, S2, -35.45, 1.2, 1.0, 0.6, 'paint', { color: '#6a7068' })); K.as('hospbed', 1, 31.5, S2, -32.6, 1.8, 0.8, 0.7, () => w.C(31.5, S2, -32.6, 1.8, 0.8, 0.7, 'paint', { color: '#c9ccc6' })); K.as('bench', 2, -30, S2, -32.6, 2.0, 0.45, 0.6, () => w.C(-30, S2, -32.6, 2.0, 0.45, 0.6, 'paint', { color: '#5a4a3a' }));
  K.papers(-30, -35.6, 30, -32.4, S2, 30); K.shards(-35.6, -35.2, -33.6, -32.6, S2, 10); Dr.drift(-35.3, S2, -34, 1.0, 1.4, 0.18);
  // archive (locked, key) — its storeroom behind the stairwell is only reachable from inside
  addLockedRoom(w, {
    id: 'fac_archive', name: '資料室', key: 'key_fac_arc',
    x0: -32.7, z0: -52, x1: -10, z1: -36, y0: S2, h: WH, t: 0.2, walls: 's', roof: false, floor: false, mat: 'concrete',
    door: { side: 's', at: -22, w: 1.2, h: 2.2, color: '#6a5a48' },
    loot: [
      { type: 'filing', x: -30.2, z: -51.45 }, { type: 'filing', x: -29.5, z: -51.45 }, { type: 'filing', table: 'lk_server', x: -14.2, z: -51.45 },
      { type: 'safe', table: 'lk_fac_safe1', x: -11.0, z: -51.2 }, { type: 'crate', table: 'lk_cache', x: -11.2, z: -37.6, rot: PI / 2 },
      { type: 'computer', x: -27.6, y: S2 + 0.75, z: -37.5, rot: PI },
    ],
    props: () => {
      K.rack(-31.5, -46, 7.5, S2, 2.6, 0.8, '#5a5e58'); K.rack(-19.5, -46, 7, S2, 2.6, 0.8, '#5a5e58');
      K.rack(-31.5, -41.6, 7.5, S2, 2.6, 0.8, '#5a5e58'); K.rack(-19.5, -41.6, 7, S2, 2.6, 0.8, '#5a5e58');
      K.desk(-28, S2, -37.5); K.chair(-28, S2, -38.5, 0);
      K.lamp(-21, S2 + WH, -44); K.lamp(-28, S2 + WH, -44); K.light(-22, -43.8, S2); K.light(-28, -38.5, S2);
      K.papers(-31, -50, -12, -38, S2, 24); K.floor(-32.6, -51.8, -10.1, -36.1, S2, 'carpet', 0.5);
    },
  });
  // infirmary
  K.floor(10.1, -51.8, 32.6, -36.1, S2, 'lino');
  for (const bx of [13.5, 17.5, 21.5, 25.5]) {
    K.as('hospbed', 0, bx, S2, -50.4, 1.0, 1.08, 2.25, () => { w.C(bx, S2, -50.4, 1.0, 0.6, 2.2, 'paint', { color: '#d8dad4' }); w.C(bx, S2 + 0.6, -51.1, 0.9, 0.12, 0.5, 'paint', { color: '#f0f0ea', collide: false });
    w.C(bx, S2 + 0.6, -50.0, 0.96, 0.06, 1.4, 'paint', { color: '#7f9aa0', collide: false }); w.C(bx, S2, -51.56, 1.0, 1.1, 0.06, 'metal', NC); });
    K.as('ivstand', 0, bx + 0.7, S2, -51.2, 0.5, 1.9, 0.5, () => { Dr.cyl(bx + 0.7, S2, -51.2, 0.02, 1.8, '#b8bcb8', 'y', 5); w.C(bx + 0.7, S2 + 1.55, -51.2, 0.12, 0.22, 0.05, 'pane', NC); });   // IV stand
  }
  for (const cx of [15.5, 19.5, 23.5]) K.as('curtain', 1, cx, S2 + 0.3, -50.3, 0.12, 1.75, 2.6, () => w.C(cx, S2 + 0.3, -50.3, 0.04, 1.7, 2.6, 'paint', { color: '#8fb0a4' }), { rep: true, tint: '#9db8ac' });   // curtains
  for (const cx of [15.5, 19.5, 23.5]) { for (const z of [-51.58, -49.02]) { w.B(cx - 0.015, S2, z - 0.015, cx + 0.015, S2 + 2.06, z + 0.015, 'metal', NC); w.B(cx - 0.22, S2, z - 0.02, cx + 0.22, S2 + 0.03, z + 0.02, 'metal', NC); } w.B(cx - 0.012, S2 + 2.03, -51.58, cx + 0.012, S2 + 2.055, -49.02, 'metal', NC); }   // on stands
  K.as('locker', 0, 30.8, S2, -51.3, 2.4, 1.9, 0.6, () => { w.C(30.8, S2, -51.3, 2.4, 1.9, 0.6, 'paint', { color: '#e0e2dc' }); for (const gx of [30.2, 31.4]) w.C(gx, S2 + 0.9, -50.99, 1.0, 0.9, 0.012, 'pane', NC); }, { rep: true, tint: '#d8dcd4' });
  K.desk(27, S2, -37.2, false, 1); K.chair(27, S2, -38.2, 0); K.as('hospbed', 1, 15, S2, -40.5, 1.9, 0.98, 0.7, () => { w.C(15, S2, -40.5, 1.9, 0.8, 0.7, 'paint', { color: '#c9ccc6' }); w.C(15, S2 + 0.8, -40.5, 1.9, 0.08, 0.7, 'paint', { collide: false, color: '#5d7a86' }); });
  K.chair(22.5, S2, -42, 0, true); K.papers(11, -48, 31, -37, S2, 12); Dr.drift(22, S2, -51.3, 1.4, 0.8, 0.2); K.shards(15, -51.6, 29, -50.9, S2, 10);
  w.lootAt('medcase', 12.0, S2, -38.4); w.lootAt('medcase', 30.8, S2 + 1.9, -51.3); w.lootAt('medcase', 17.5, S2 + 0.6, -49.8, 0.2);
  K.lamp(16, S2 + WH, -44); K.lamp(26, S2 + WH, -44); K.light(16, -44, S2); K.light(27, -44.5, S2);
  // storerooms 2F
  w.lootAt('filing', -35.4, S2, -48.0, PI / 2); w.lootAt('jacket', -34.0, S2, -51.0, 0.8);
  w.lootAt('military', 35.2, S2, -49.0, PI / 2); K.light(34.3, -47, S2);
  // open-plan office: cubicles (1.4 m screens = crouch cover, no long sightline across the floor)
  K.floor(-35.8, -31.9, -6.1, -16.2, S2, 'carpet', 0.5);
  const lootDesk = new Set(['-32:-27.5', '-22:-20.5', '-12:-27.5']);
  for (const dx of [-32, -27, -22, -17, -12]) for (const dz of [-27.5, -20.5]) {
    const nrow = dz < -24;
    K.desk(dx, S2, dz, false, lootDesk.has(dx + ':' + dz) ? 0 : (nrow ? 1 : -1));
    K.chair(dx + 0.15, S2, dz + (nrow ? 0.95 : -0.95), nrow ? PI : 0, R() < 0.3);
  }
  for (const px of [-29.5, -24.5, -19.5, -14.5]) for (const dz of [-27.3, -20.7]) K.as('partition', 1, px, S2, dz, 0.08, 1.4, 2.2, () => w.C(px, S2, dz, 0.08, 1.4, 2.2, 'paint', { color: '#7d8a94' }), { rep: true });
  for (const pz of [-28.46, -19.54]) K.as('partition', 0, -22.25, S2, pz, 22.5, 1.4, 0.08, () => w.B(-33.5, S2, pz - 0.04, -11, S2 + 1.4, pz + 0.04, 'paint', { color: '#7d8a94' }), { rep: true });
  K.as('copier', 1, -35.2, S2, -19, 0.8, 1.2, 1.4, () => w.C(-35.2, S2, -19, 0.8, 1.2, 1.4, 'paint', { color: '#d0d2cc' })); K.as('cabinet', 2, -8, S2, -17, 2.4, 1.1, 0.6, () => w.C(-8, S2, -17, 2.4, 1.1, 0.6, 'paint', { color: '#8a8f88' }), { rep: true });   // copier, sideboard
  w.lootAt('computer', -32.3, S2 + 0.75, -27.6); w.lootAt('computer', -22.3, S2 + 0.75, -20.6); w.lootAt('computer', -12.3, S2 + 0.75, -27.6);
  w.lootAt('jacket', -27.0, S2, -24.0, 1.1); w.lootAt('jacket', -17.0, S2, -18.0, 2.3); w.lootAt('filing', -35.45, S2, -24.0, PI / 2);
  K.lamp(-28, S2 + WH, -24); K.lamp(-16, S2 + WH, -24); K.light(-29, -24, S2); K.light(-15, -24, S2); K.papers(-34, -31, -8, -17, S2, 30);
  Dr.drift(-33, S2, -17, 1.4, 0.8, 0.18); Dr.drift(-15, S2, -17, 1.6, 0.8, 0.2);
  // conference
  K.floor(-5.9, -31.9, 5.9, -16.2, S2, 'carpet', 0.5);
  w.look('longtable', () => { w.C(0, S2, -24, 7, 0.75, 2, 'wood', { visible: false }); w.C(0, S2 + 0.68, -24, 7, 0.07, 2, 'wood', NC); for (const tx of [-2.6, 2.6]) w.C(tx, S2, -24, 0.5, 0.68, 1.2, 'paint', { collide: false, color: '#3a3f44' }); }, (place) => { for (const s of [-1, 1]) K.into(place, 'longtable', s < 0 ? 2 : 0, 0, S2, -24 + s * 0.5, 7, 0.75, 1.0, { rep: true }); });
  for (const cx of [-2.5, -1.25, 0, 1.25, 2.5]) { K.chair(cx, S2, -25.45, 0, cx === 1.25); K.chair(cx, S2, -22.55, PI, cx === -2.5); }
  w.lootAt('computer', -3.0, S2 + 0.75, -24.2, PI / 2);
  w.C(0, S2 + 1.0, -16.45, 4, 2, 0.08, 'paint', { color: '#e8e8e2', collide: false });
  w.C(-5.86, S2 + 1.0, -28.5, 0.04, 1.2, 3.0, 'paint', { color: '#f0f0ea', collide: false }); S('撤収計画', '第三次 — 資料搬出', -5.83, S2 + 1.9, -28.5, 'e', 1.6, 'red');   // whiteboard
  K.lamp(0, S2 + WH, -24); K.light(0, -25, S2);
  // rest room (bunks) — the floor has collapsed into the cafeteria: a drop-down route to 1F
  for (const by of [9, 12, 15, 18]) K.as('bunk', 0, by, S2, -17.6, 1.0, 1.62, 2.05, () => { w.C(by, S2, -17.6, 1.0, 0.5, 2.0, 'paint', { color: '#5a5f52' }); w.C(by, S2 + 1.4, -17.6, 1.0, 0.12, 2.0, 'paint', { color: '#5a5f52', collide: false }); for (const pz of [-18.55, -16.65]) w.C(by - 0.45, S2, pz, 0.06, 1.5, 0.06, 'metal', NC); });
  K.locker(16.6, S2, -31.55, 5, false, '#4f5d52');
  Dr.rubble(16.4, S2, -26.6, 0.6, 8, 0.14); Dr.rubble(14.4, S2, -24.6, 0.5, 8, 0.14); Dr.rubble(18.3, S2, -24.4, 0.4, 6, 0.14); Dr.rubble(16.4, S2, -22.6, 0.6, 8, 0.14);
  for (const rx of [15.3, 16.2, 17.4]) Dr.cyl(rx, S2 - 0.2, HOLE_2F.z0 - 0.05, 0.015, 0.5 + R() * 0.5, '#5a3a2a', 'z', 5);
  K.as('shipcrate', 0, 12.5, S2, -23.5, 0.9, 0.45, 0.9, () => w.C(12.5, S2, -23.5, 0.9, 0.45, 0.9, 'wood')); K.chair(11.2, S2, -23, 0, true); K.papers(7, -31, 19, -19, S2, 10);
  w.lootAt('jacket', 9.0, S2 + 0.5, -17.6, 0.4); w.lootAt('jacket', 15.0, S2 + 0.5, -17.0, 1.4); w.lootAt('jacket', 18.8, S2, -30.4, 0.2); w.lootAt('crate', 7.0, S2, -30.8);
  K.lamp(13, S2 + WH, -24); K.light(10.5, -27, S2);
  // comms room
  for (const rx of [22.5, 24]) K.as('rack42', 0, rx, S2, -31.3, 1.2, 2.0, 0.9, () => { w.C(rx, S2, -31.3, 1.2, 2.0, 0.9, 'paint', { color: '#2c3034' }); for (const y of [0.6, 1.0, 1.4]) w.C(rx, S2 + y, -30.84, 1.0, 0.04, 0.012, 'led', NC); }, { rep: true });
  K.desk(31, S2, -22, false, 1); K.desk(31, S2, -27, false, 1); K.chair(31, S2, -21, PI); K.chair(31.4, S2, -25.8, PI, true);
  K.as('console', 3, 35.3, S2, -24.6, 0.75, 1.5, 3.6, () => { w.C(35.3, S2, -24.6, 0.7, 1.1, 3.6, 'paint', { color: '#4a5a4a' }); for (const sz of [-25.8, -24.6, -23.4]) w.C(34.94, S2 + 1.15, sz, 0.012, 0.4, 0.8, sz === -24.6 ? 'screen' : 'paint', { color: '#0a0c0e', collide: false }); }, { rep: true });   // radio console
  Dr.cyl(26, S2, -17, 0.05, 3.7, '#70767a', 'y', 6); S('通信規律', '平文送信 禁止', 20.115, S2 + 2.0, -26, 'e', 1.2, 'red');
  w.lootAt('computer', 30.6, S2 + 0.75, -22.1); w.lootAt('computer', 30.6, S2 + 0.75, -27.1); w.lootAt('military', 34.9, S2, -18.5, PI / 2); w.lootAt('toolbox', 22.0, S2, -18.0);
  K.lamp(28, S2 + WH, -24); K.light(27, -24, S2);
  // director's office
  K.floor(-9.9, -51.8, 9.9, -36.1, S2, 'carpet', 0.5);
  w.look('bigdesk', () => { w.C(0, S2, -46, 2.8, 0.78, 1.2, 'wood'); w.C(0, S2 + 0.78, -46, 3.0, 0.04, 1.3, 'paint', { collide: false, color: '#2a2420' }); }, (place) => place('bigdesk', 0, S2, -46, 0, { s: [1.5, 1.035, 1.35] }));
  K.as('sofa', 0, -6, S2, -38.8, 3, 0.86, 1.0, () => { w.C(-6, S2, -38.8, 3, 0.45, 1.0, 'tarp'); w.C(-6, S2 + 0.45, -39.2, 3, 0.4, 0.2, 'tarp', NC); }); K.as('lowtable', 0, -6, S2, -41, 1.6, 0.44, 0.8, () => w.C(-6, S2, -41, 1.6, 0.4, 0.8, 'wood', { noNav: true }));   // sofa + low table
  K.as('bookshelf_a', 0, 0, S2, -51.45, 6, 2.2, 0.42, () => { w.C(0, S2, -51.4, 6, 2.2, 0.5, 'wood'); for (const y of [0.5, 1.0, 1.5]) for (let bx = -2.7; bx < 2.6; bx += 0.6) if (R() < 0.75) w.C(bx + 0.3, S2 + y, -51.12, 0.5, 0.36, 0.06, 'paint', { collide: false, color: ['#5a2a22', '#2a3a5a', '#3a4a2a', '#6a5a3a'][Math.floor(R() * 4)] }); }, { rep: true });
  K.chair(0, S2, -47.3, 0); K.chair(-1, S2, -44.6, PI, true); K.papers(-8, -50, 8, -38, S2, 18);
  K.lamp(0, S2 + WH, -44); K.light(0, -42.5, S2); Dr.drift(5, S2, -51.2, 1.3, 0.8, 0.2);
  // …locked: the top-tier keycard room of this map (two 最高機密金庫, the guard detail's kit)
  addLockedRoom(w, {
    id: 'fac_director', name: '所長室', key: 'kc_fac_dir',
    x0: -10, z0: -52, x1: 10, z1: -36, y0: S2, h: WH, t: 0.2, walls: 's', roof: false, floor: false, mat: 'wallp',
    door: { side: 's', at: 0, w: 1.3, h: 2.2, color: '#3a2c26' },
    loot: [
      { type: 'safe', table: 'lk_vault', x: 9.0, z: -51.2 }, { type: 'safe', table: 'lk_vault', x: -9.0, z: -51.2 },
      { type: 'computer', table: 'lk_server', x: -0.7, y: S2 + 0.78, z: -46.3 }, { type: 'filing', table: 'lk_server', x: -9.4, z: -46.0, rot: PI / 2 },
      { type: 'filing', x: -9.4, z: -47.2, rot: PI / 2 }, { type: 'military', table: 'lk_military', x: 9.4, z: -44.0, rot: -PI / 2 },
      { type: 'weaponbox', table: 'lk_weapons', x: 7.6, z: -37.0 }, { type: 'medcase', x: -9.3, z: -42.6, rot: PI / 2 },
      { type: 'jacket', x: 4.6, z: -39.6, rot: 0.6 },
    ],
  });

  // =========================== roof
  outer(L_RF, { e: [{ at: -25.77, w: 1.5, y0: 0, y1: 1.0 }] }, 1.0, false);   // parapet (gap: fire-escape landing)
  for (const [a, b, c, d] of [[x0 - 0.28, z0 - 0.28, x1 + 0.28, z0 + 0.28], [x0 - 0.28, z1 - 0.28, x1 + 0.28, z1 + 0.28], [x0 - 0.28, z0, x0 + 0.28, z1], [x1 - 0.28, z0, x1 + 0.28, -26.6], [x1 - 0.28, -24.95, x1 + 0.28, z1]]) {
    w.B(a, L_RF + 1.0, b, c, L_RF + 1.06, d, 'concreteDark', NC); w.B(a + 0.03, L_RF + 1.06, b + 0.03, c - 0.03, L_RF + 1.13, d - 0.03, 'snow', SNOW);
  }
  const huts = WELLS.map((W) => ({ x0: W.x0 - 0.5, x1: W.x1 + 0.5, z0: WN - 0.3, z1: WS + 0.3 }));
  for (const r of rectMinus({ x0: x0 + 0.2, x1: x1 - 0.2, z0: z0 + 0.2, z1: z1 - 0.2 }, [...huts, { x0: -7, x1: 7, z0: -41, z1: -27 }, { x0: 33, x1: 35.8, z0: -27.5, z1: -24 }])) w.B(r.x0, L_RF + 0.012, r.z0, r.x1, L_RF + 0.05, r.z1, 'snow', SNOW);
  for (const [ax, az, aw, ad] of [[-22, -46, 3, 2], [-14, -46, 3, 2], [20, -24, 2.4, 2.4], [26, -46, 3, 2]]) {
    if (w.props.has('roofunit')) { K.as('roofunit', 0, ax, L_RF, az, aw, 1.75, ad, () => w.C(ax, L_RF, az, aw, 1.6, ad, 'metal'), { rep: true }); continue; }
    w.C(ax, L_RF, az, aw, 1.6, ad, 'metal'); w.C(ax, L_RF + 1.6, az, aw * 0.7, 0.3, ad * 0.7, 'rust', NC);
    w.C(ax, L_RF + 1.9, az, aw * 0.74, 0.1, ad * 0.74, 'snow', SNOW); w.C(ax, L_RF + 0.5, az + ad / 2 + 0.01, aw * 0.8, 0.8, 0.02, 'paint', { collide: false, color: '#22282a' });
  }
  K.as('duct', 0, -18, L_RF + 0.2, -46, 5, 0.65, 0.7, () => w.B(-20.5, L_RF + 0.25, -46.35, -15.5, L_RF + 0.85, -45.65, 'metal'), { rep: true }); w.B(-20.5, L_RF + 0.85, -46.3, -15.5, L_RF + 0.93, -45.7, 'snow', SNOW);   // duct between the units
  for (const [vx, vz] of [[-26, -24], [-10, -20], [12, -48], [28, -20]]) { K.as('ventcap', 0, vx, L_RF, vz, 0.95, 1.3, 0.95, () => { w.C(vx, L_RF, vz, 0.8, 1.1, 0.8, 'concreteDark'); w.C(vx, L_RF + 1.1, vz, 1.0, 0.08, 1.0, 'metal', NC); }); w.C(vx, L_RF + 1.18, vz, 0.96, 0.08, 0.96, 'snow', SNOW); }
  K.bags(-21, -21.3, -17, -20.6, 1.0, L_RF); K.bags(12, -21.3, 16, -20.6, 1.0, L_RF);   // lookout positions
  w.C(24, L_RF, -38.5, 0.5, 1.5, 0.5, 'metal'); Dr.cyl(24, L_RF + 1.9, -38.8, 1.1, 0.1, '#c9ccc6', 'z', 16); Dr.cyl(24, L_RF + 1.5, -38.5, 0.06, 0.5, '#5a6066', 'y', 6);   // dish
  // helipad marking (kept clear of snow), corner lights, windsock
  const pad = (a, b, c, d) => w.B(a, L_RF + 0.012, b, c, L_RF + 0.02, d, 'paint', { collide: false, color: '#d8c040' });
  pad(-5.5, -39.5, 5.5, -39.2); pad(-5.5, -28.8, 5.5, -28.5); pad(-5.5, -39.5, -5.2, -28.5); pad(5.2, -39.5, 5.5, -28.5);
  pad(-2.2, -36.5, -1.6, -31.5); pad(1.6, -36.5, 2.2, -31.5); pad(-1.6, -34.3, 1.6, -33.7);
  for (const [lx, lz] of [[-6.2, -40.2], [6.2, -40.2], [-6.2, -27.8], [6.2, -27.8]]) { w.C(lx, L_RF, lz, 0.2, 0.14, 0.2, 'led', NC); Dr.glow(lx, L_RF + 0.25, lz, '#30e070', true); }
  Dr.cyl(9.6, L_RF, -40.6, 0.04, 3.2, '#b8bcb8', 'y', 6); w.B(9.6, L_RF + 2.8, -40.7, 10.6, L_RF + 3.15, -40.5, 'paint', { collide: false, color: '#d05a18' });
  S('ヘリポート', '回収機 待機 90秒', 7.5, L_RF + 0.55, -28.89, 's', 1.1, 'warn');
  rt.addHeliRadio(7.5, L_RF, -29.2);
  w.lootAt('military', -8.5, L_RF, -23.0, 0.2); w.lootAt('toolbox', 14.2, L_RF, -46.5);
  w.C(30, L_RF, -26, 0.25, 7, 0.25, 'metal'); w.C(30, L_RF + 6.6, -26, 1.6, 0.08, 0.08, 'metal', NC); w.C(30, L_RF + 5.2, -26, 0.08, 0.08, 1.2, 'metal', NC);
  rt.beaconAt(30, L_RF + 7.2, -26);

  // =========================== facade
  // canopy over the main entrance
  w.B(-4, 3.0, -16.2, 4, 3.25, -13.6, 'concreteDark'); w.B(-3.9, 3.25, -16, 3.9, 3.4, -13.7, 'snow', SNOW);
  for (const px of [-3.7, 3.7]) w.C(px, 0, -13.9, 0.25, 3.0, 0.25, 'metal');
  rt.signAt(0, 4.05, -15.8);
  for (const bx of [-5.2, 5.2]) { Dr.cyl(bx, 0, -12.2, 0.14, 0.9, '#c8a020', 'y', 8); w.C(bx, 0, -12.2, 0.3, 0.9, 0.3, 'metal', { visible: false }); }
  // plinth, string courses, corner quoins, downpipes
  const doorOps = { n: [{ at: -24.5, w: 3 }, { at: 14.5, w: 2 }], s: [{ at: 0, w: 3.2 }, { at: 28, w: 4 }, { at: -28, w: 7.6 }], w: [{ at: -33.5, w: 2 }], e: [{ at: -33.5, w: 2 }] };
  const dop = (l) => l.map((p) => ({ ...p, y0: 0, y1: 0.6 }));
  const nW = w.windows?.length || 0;
  w.wall('x', z0 - 0.23, x0 - 0.26, x1 + 0.26, 0, 0.55, 0.06, 'concreteDark', dop(doorOps.n), NC); w.wall('x', z1 + 0.23, x0 - 0.26, x1 + 0.26, 0, 0.55, 0.06, 'concreteDark', dop(doorOps.s), NC);
  w.wall('z', x0 - 0.23, z0 - 0.2, z1 + 0.2, 0, 0.55, 0.06, 'concreteDark', dop(doorOps.w), NC); w.wall('z', x1 + 0.23, z0 - 0.2, z1 + 0.2, 0, 0.55, 0.06, 'concreteDark', dop(doorOps.e), NC);
  if (w.windows) w.windows.length = nW;
  for (const y of [L_2F - 0.3, L_RF - 0.3]) {
    w.B(x0 - 0.27, y, z0 - 0.27, x1 + 0.27, y + 0.3, z0 - 0.2, 'concreteDark', NC); w.B(x0 - 0.27, y, z1 + 0.2, x1 + 0.27, y + 0.3, z1 + 0.27, 'concreteDark', NC);
    w.B(x0 - 0.27, y, z0, x0 - 0.2, y + 0.3, z1, 'concreteDark', NC); w.B(x1 + 0.2, y, z0, x1 + 0.27, y + 0.3, z1, 'concreteDark', NC);
  }
  for (const [qx, qz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) w.C(qx, 0, qz, 0.56, L_RF + 1.0, 0.56, 'concreteDark', NC);
  for (const [px, pz] of [[-12, z1 + 0.3], [12.5, z1 + 0.3], [-30.5, z0 - 0.3], [-3, z0 - 0.3], [9, z0 - 0.3], [x0 - 0.3, -44], [x1 + 0.3, -46.5]]) Dr.cyl(px, 0.1, pz, 0.07, L_RF + 0.6, '#4a4f50', 'y', 6);
  // wall-mounted condensers (above head height), door lamps, signs
  for (const [ax, az, sx] of [[-20, z0 - 0.44, 0], [6, z0 - 0.44, 0], [x1 + 0.44, -47, 1], [x0 - 0.44, -24, 1]]) K.as('aircon', sx ? (ax > 0 ? 1 : 3) : az < MB.z0 ? 2 : 0, ax, 2.9, az, sx ? 0.5 : 1.1, 0.8, sx ? 1.1 : 0.5, () => w.C(ax, 2.9, az, sx ? 0.6 : 1.1, 0.8, sx ? 1.1 : 0.6, 'metal', NC));
  for (const [lx, lz] of [[14.5, z0 - 0.3], [28, z1 + 0.3], [x0 - 0.3, -33.5], [0, -13.7]]) { w.C(lx, lz === -13.7 ? 2.9 : 2.75, lz, 0.4, 0.1, 0.25, 'lamp', NC); Dr.glow(lx, 2.6, lz, '#ffe6b8', true); }
  S('搬入口', 'LOADING', 28, 3.6, z1 + 0.215, 's', 2.0, 'blue'); S('第二実験室 通用口', '関係者以外立入禁止', 14.5, 2.7, z0 - 0.215, 'n', 1.6, 'red');
  S('非常口', 'EXIT', x0 - 0.215, 2.7, -33.5, 'w', 1.0, 'green'); S('地下駐車場', 'B1 PARKING ▼', -28, 1.5, z1 + 0.215, 's', 2.4, 'blue');
  S('危険 壁崩落', '立入禁止', -21.6, 1.8, z0 - 0.215, 'n', 1.2, 'warn');
  // loading dock: bumpers, pallets, snow ploughed aside
  for (const bx of [25.6, 30.4]) w.C(bx, 0, z1 + 0.35, 0.3, 1.0, 0.3, 'hazard', { uvs: 1 });
  K.pallet(32.5, 0, -13.6, 0.8); K.pallet(23.6, 0, -13.2, 0); Dr.drift(22.6, 0, -14.6, 1.6, 1.2, 0.45); Dr.drift(33.6, 0, -14.9, 1.5, 1.0, 0.4);
  // wind-blown drifts against the building (north = windward)
  Dr.driftLine('x', z0 - 1.0, -36, -27, 0, 2.0, 0.5); Dr.driftLine('x', z0 - 1.0, -22, 12.5, 0, 2.2, 0.5); Dr.driftLine('x', z0 - 1.0, 16.5, 19.5, 0, 1.8, 0.45); Dr.driftLine('x', z0 - 1.0, 27, 36, 0, 2.0, 0.5);
  Dr.driftLine('z', x0 - 0.9, -52, -36, 0, 1.6, 0.4); Dr.driftLine('z', x0 - 0.9, -31, -17, 0, 1.4, 0.35); Dr.driftLine('z', x1 + 0.9, -24, -17, 0, 1.4, 0.35);
  Dr.driftLine('x', z1 + 0.8, -22, -6, 0, 1.2, 0.3); Dr.driftLine('x', z1 + 0.8, 6, 24, 0, 1.2, 0.3);
  Dr.driftLine('x', z0 + 1.0, -30, 30, L_RF, 1.2, 0.3);
  Dr.rubble(-24.5, 0, -53.6, 2.2, 22, 0.2);
}

/** Straight flight of 9 steps (2.1 m) in lane centred on cx starting at zs, dir -1 = north / +1 = south. */
function flight(w, cx, zs, dir, yFrom, base, wd = 1.4) {
  const n = 9, sr = 2.1 / n, run = 0.32;
  for (let i = 0; i < n; i++) {
    const a = zs + dir * i * run, b = zs + dir * (i + 1) * run;
    w.B(cx - wd / 2, base, Math.min(a, b), cx + wd / 2, yFrom + (i + 1) * sr, Math.max(a, b), 'concrete');
  }
}

// ------------------------------------------------------------ fire escape (east wall): ground ⇄ 2F corridor ⇄ roof, in the open
function fireEscape(w, K, Dr) {
  const xa = MB.x1 + 0.2, xb = xa + 1.7, xc = (xa + xb) / 2, RUN = 18 * 0.32;
  const zL0 = -35.2, zL1 = -32.4;                                                  // 2F landing
  w.B(xa, L_2F - 0.14, zL0, xb, L_2F, zL1, 'metal');
  w.stairs(xc, zL0 - RUN, 's', 1.6, FH, 0, 'metal');                                 // ground → 2F (rises southwards)
  w.stairs(xc, zL1, 's', 1.6, FH, L_2F, 'metal');                                    // 2F → roof
  const zT = zL1 + RUN;
  w.B(xa, L_RF - 0.14, zT, xb, L_RF, zT + 1.75, 'metal');                           // roof landing (parapet gap at z −25.77)
  const rail = { color: '#3a4046' };
  w.B(xb - 0.05, L_2F, zL0, xb, L_2F + 1.05, zL1, 'paint', rail);
  w.B(xb - 0.05, L_RF, zT, xb, L_RF + 1.05, zT + 1.75, 'paint', rail); w.B(xa, L_RF, zT + 1.7, xb, L_RF + 1.05, zT + 1.75, 'paint', rail);
  for (const [pz, h] of [[zL0 + 0.06, L_2F - 0.14], [zL1 + 0.1, L_2F - 0.14], [zT + 0.1, L_RF - 0.14], [zT + 1.65, L_RF - 0.14]]) {
    Dr.cyl(xb - 0.1, 0, pz, 0.06, h, '#3a4046', 'y', 6); w.C(xb - 0.1, 0, pz, 0.13, h, 0.13, 'metal', { visible: false });
  }
  for (let i = 2; i < 18; i += 4) {                                                 // stringer posts + handrail stubs (visual)
    Dr.cyl(xb - 0.06, (i * FH) / 18, zL0 - RUN + i * 0.32, 0.025, 1.0, '#3a4046', 'y', 5);
    Dr.cyl(xb - 0.06, L_2F + (i * FH) / 18, zL1 + i * 0.32, 0.025, 1.0, '#3a4046', 'y', 5);
  }
  w.B(xa + 0.1, L_2F + 0.002, zL0 + 0.1, xb - 0.1, L_2F + 0.03, zL1 - 0.1, 'snow', SNOW);
  Dr.sign('非常階段', '2F・屋上', MB.x1 + 0.215, 2.2, zL0 - RUN - 1.2, 'e', 1.2, 'green');
  Dr.drift(xc, 0, zL0 - RUN - 0.8, 1.4, 1.2, 0.3);
}

// ------------------------------------------------------------ freight tunnel (B1 → beyond the north fence)
function tunnel(w, K, M, rt, Dr) {
  const { x0, x1, z0, z1 } = TUN, L = L_B1, mx = (x0 + x1) / 2;
  w.wall('z', x0, z0, z1, L, WH, 0.4, 'concreteDark');
  w.wall('z', x1, z0, z1, L, WH, 0.4, 'concreteDark');
  w.wall('x', z0, x0 - 0.2, x1 + 0.2, L, WH, 0.4, 'concreteDark');
  w.B(x0, -SLAB, z0, x1, 0, z1, 'concreteDark');   // lid (its top is flush with the yard)
  for (let z = z1 - 6; z > z0 + 2; z -= 8) K.lamp(mx, L + WH, z, true, z < -100 || Math.abs(z + 60) < 4);
  for (const z of [-67, -79, -91, -103]) K.light(mx, z, L, WH - 0.02);
  for (const r of [-0.72, 0.72]) w.B(mx + r - 0.04, L, z0 + 0.5, mx + r + 0.04, L + 0.1, z1, 'rust', { collide: false });
  for (let z = z1 - 1; z > z0 + 1; z -= 1.3) w.B(mx - 1.0, L + 0.005, z - 0.1, mx + 1.0, L + 0.05, z + 0.1, 'wood', { collide: false });   // sleepers
  K.pipe('z', z0 + 0.3, z1 - 0.2, x0 + 0.35, L + 3.3, 0.1, '#5a6a70'); K.pipe('z', z0 + 0.3, z1 - 0.2, x0 + 0.32, L + 3.0, 0.05, '#8a2a22');
  w.B(x1 - 0.5, L + 3.1, z0 + 0.3, x1 - 0.22, L + 3.16, z1 - 0.2, 'metal', { collide: false });                                           // cable tray
  for (let z = -66; z > z0 + 4; z -= 12) { w.B(x0 + 0.2, L, z - 0.25, x0 + 0.3, L + WH, z + 0.25, 'concrete', { collide: false }); w.B(x1 - 0.3, L, z - 0.25, x1 - 0.2, L + WH, z + 0.25, 'concrete', { collide: false }); }
  // stripes + signs at the shutter
  for (const x of [x0 + 0.2, x1 - 0.32]) for (let i = 0; i < 4; i++) w.B(x, L + 0.3 + i * 0.8, -61.4, x + 0.12, L + 0.6 + i * 0.8, -59.2, 'paint', { collide: false, color: i % 2 ? '#1a1a1a' : '#c8a020' });
  rt.addShutter(mx, L, -60.3, x1 - x0 - 0.4);
  Dr.sign('シャッター作動注意', '非常電源で開放', x0 + 0.215, L + 2.0, -56.5, 'e', 1.6, 'warn');
  // mine cart on the rails, far end: exit hatch & ladder (visual), crates
  w.C(mx, L + 0.25, -72, 1.3, 0.9, 2.2, 'rust'); w.C(mx, L + 1.15, -72, 1.1, 0.3, 2.0, 'wood', { collide: false });
  w.C(23, L, z0 + 0.6, 2.4, 2.4, 0.4, 'paint', { color: '#4a5650', collide: false });
  for (let y = 0.3; y < WH; y += 0.35) w.B(25.2, L + y, z0 + 0.3, 25.6, L + y + 0.05, z0 + 0.36, 'metal', { collide: false });
  Dr.sign('搬出口', 'EXIT ▲ 地上', 23, L + 2.9, z0 + 0.82, 's', 1.6, 'green'); Dr.glow(23, L + 3.3, z0 + 1.2, '#30e070');
  w.lootAt('crate', 21.2, L, -100.5, 0.2); w.lootAt('jacket', 24.8, L, -84.0, 0.8);
  w.C(24.6, L, -84 - 6, 1.4, 1.1, 2.4, 'rust'); K.drum(21, L, -94, '#35506a'); K.drum(21.1, L, -94.8, '#7a3a2a'); K.pallet(24.9, L, -106, 0.9);
  Dr.rubble(21.5, L, -80, 1.2, 12, 0.14);
}

// ------------------------------------------------------------ perimeter: chain-link fence + north wall
function fenceLine(w, axis, fixed, a0, a1, gaps = []) {
  const H = 3.0, sorted = gaps.map((g) => [g.at - g.w / 2, g.at + g.w / 2]).sort((p, q) => p[0] - q[0]);
  const seg = (s0, s1) => {
    if (s1 - s0 < 0.05) return;
    if (axis === 'x') {
      w.B(s0, 0, fixed - 0.03, s1, H, fixed + 0.03, 'fence', { noBullet: true, uvs: 0.5 });
      w.B(s0, H - 0.05, fixed - 0.04, s1, H + 0.03, fixed + 0.04, 'metal', { collide: false });
      for (const y of [H + 0.22, H + 0.4]) w.B(s0, y, fixed - 0.015, s1, y + 0.025, fixed + 0.015, 'rust', { collide: false });
    } else {
      w.B(fixed - 0.03, 0, s0, fixed + 0.03, H, s1, 'fence', { noBullet: true, uvs: 0.5 });
      w.B(fixed - 0.04, H - 0.05, s0, fixed + 0.04, H + 0.03, s1, 'metal', { collide: false });
      for (const y of [H + 0.22, H + 0.4]) w.B(fixed - 0.015, y, s0, fixed + 0.015, y + 0.025, s1, 'rust', { collide: false });
    }
    for (let a = s0; a <= s1 + 0.01; a += Math.max(2, (s1 - s0) / Math.max(1, Math.round((s1 - s0) / 3)))) {
      if (axis === 'x') w.C(a, 0, fixed, 0.1, H + 0.45, 0.1, 'metal'); else w.C(fixed, 0, a, 0.1, H + 0.45, 0.1, 'metal');
    }
  };
  let cur = a0;
  for (const [g0, g1] of sorted) { seg(cur, g0); cur = g1; }
  seg(cur, a1);
}

function perimeter(w, K, Dr) {
  const H = F_HALF;
  // north: concrete wall
  w.wall('x', -H, -H - 0.2, H + 0.2, 0, 3.4, 0.35, 'concreteDark');
  for (let a = -H; a <= H; a += 6) { w.C(a, 0, -H, 0.5, 3.7, 0.5, 'concrete'); w.C(a, 3.7, -H, 0.46, 0.1, 0.46, 'snow', SNOW); }
  for (let a = -H; a < H; a += 55) w.B(a + 0.3, 3.4, -H - 0.16, Math.min(H, a + 55) - 0.3, 3.5, -H + 0.16, 'snow', SNOW);
  Dr.driftLine('x', -H + 1.1, -H + 2, 18, 0, 2.2, 0.5); Dr.driftLine('x', -H + 1.1, 28, H - 2, 0, 2.2, 0.5);
  // others: chain-link with the gate (south), a breach (east) and the drainage culvert (west)
  fenceLine(w, 'x', H, -H, H, [{ at: 0, w: 10.6 }]);
  fenceLine(w, 'z', H, -H, H, [{ at: -80, w: 2.6 }]);
  fenceLine(w, 'z', -H, -H, H, [{ at: 60, w: 2.6 }]);
  Dr.driftLine('z', H - 0.9, -H + 4, -84, 0, 1.4, 0.35); Dr.driftLine('z', H - 0.9, -74, H - 12, 0, 1.4, 0.35);
  Dr.driftLine('z', -H + 0.9, -H + 12, 56, 0, 1.4, 0.35); Dr.driftLine('z', -H + 0.9, 64, H - 12, 0, 1.4, 0.35);
  Dr.driftLine('x', H - 0.9, -H + 12, -8, 0, 1.4, 0.3); Dr.driftLine('x', H - 0.9, 8, H - 12, 0, 1.4, 0.3);
  // torn fence leaf at the breach, bent post, warning signs
  const leaf = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.6), MATS.fence);
  leaf.position.set(H + 0.6, 1.3, -81.6); leaf.rotation.y = 0.9; leaf.rotation.z = 0.12; w.objects.add(leaf);
  Dr.rubble(H - 1, 0, -80, 1.6, 8, 0.1);
  for (const [sx, sz, f] of [[H - 0.05, -70, 'w'], [H - 0.05, 20, 'w'], [-H + 0.05, -40, 'e'], [-H + 0.05, 30, 'e'], [-40, H - 0.05, 'n'], [50, H - 0.05, 'n']]) Dr.sign('立入禁止', '軍事管理区域 — 発砲警告', sx, 1.8, sz, f, 1.8, 'red');
  // drainage culvert (west): concrete channel with a grate
  w.B(-H - 4, -0.2, 58.6, -H + 3, 0.6, 58.9, 'concrete'); w.B(-H - 4, -0.2, 61.1, -H + 3, 0.6, 61.4, 'concrete');
  w.B(-H - 4, 0.0, 58.9, -H + 3, 0.02, 61.1, 'paint', { collide: false, color: '#3a3c38' });
  w.B(-H + 3, 0.0, 59.2, -H + 9, 0.02, 60.8, 'paint', { collide: false, color: '#8fa0aa' });   // frozen run-off
  // gate posts + sign bridge
  for (const px of [-5.6, 5.6]) w.C(px, 0, H, 0.6, 4.6, 0.6, 'concrete');
  w.B(-5.9, 4.6, H - 0.3, 5.9, 5.3, H + 0.3, 'concreteDark'); w.B(-5.8, 5.3, H - 0.25, 5.8, 5.42, H + 0.25, 'snow', SNOW);
  // invisible blockers outside every opening (keep everyone in the zone)
  const block = (bx0, bz0, bx1, bz1) => w.B(bx0, 0, bz0, bx1, 4, bz1, 'concrete', { visible: false, noBullet: true });
  block(-6, H + 4.5, 6, H + 5); block(-6, H, -5.6, H + 5); block(5.6, H, 6, H + 5);
  block(H + 4.5, -82, H + 5, -78); block(H, -82, H + 5, -81.4); block(H, -78.6, H + 5, -78);
  block(-H - 5, 58, -H - 4.5, 62); block(-H - 5, 58.2, -H, 58.6); block(-H - 5, 61.4, -H, 61.8);
  // floodlight masts (lamp heads light up with the emergency power)
  for (const [fx, fz, dx, dz] of [[5.8, 78, -1, 0], [-5.8, 22, 1, 0], [-38, -14.5, -1, 0], [42, 33, 1, 0], [-52, -27.5, -1, 0], [42, -66, 0, 1], [-53, -66, 0, 1], [8, -66, 0, 1], [-52, 52, -1, 0], [54, 52, 1, 0]]) K.flood(fx, fz, 7, dx, dz);
  // solar lamps on their own batteries, where one has to choose a way in the dark: the crossings, the main door
  const L = townLights(w), NCc = (color) => ({ collide: false, color });
  for (const [x, z, dx] of [[-5.6, 38.2, 1], [-52.6, 49.4, 1], [42.0, 34.6, -1]]) {
    Dr.cyl(x, 0, z, 0.055, 5.2, '#7d8486', 'y', 8); w.C(x, 0, z, 0.18, 2.0, 0.18, 'metal', { visible: false }); w.C(x, 5.2, z, 0.62, 0.035, 0.46, 'paint', NCc('#141b2a')); w.C(x, 3.4, z, 0.2, 0.34, 0.16, 'paint', NCc('#8c9290'));
    const X = x + dx * 0.55; w.B(Math.min(x, X), 4.86, z - 0.02, Math.max(x, X), 4.9, z + 0.02, 'paint', NCc('#7d8486'));
    w.C(X, 4.84, z, 0.4, 0.07, 0.2, 'paint', NCc('#b9bdb8')); if (w.props.on) L.head(X, 4.83, z, 0.32, 0.13, 3.6, 18);
  }
  L.wall(0, 2.86, -15.72, 0, 1, 2.6, 13);
}

function towers(w, Dr) {
  const P = 5.2, hw = 1.8, run = Math.ceil(P / 0.24) * 0.32;
  const tower = (cx, cz, sx, loot) => {
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) w.C(cx + dx * 1.6, 0, cz + dz * 1.6, 0.25, P, 0.25, 'wood');
    for (const dz of [-1.6, 1.6]) w.B(cx - 1.6, 2.4, cz + dz - 0.05, cx + 1.6, 2.55, cz + dz + 0.05, 'wood', { collide: false });   // bracing
    w.B(cx - hw, P - 0.2, cz - hw, cx + hw, P, cz + hw, 'wood');
    const t = 0.12, h = 1.1, y = P;
    w.B(cx - hw, y, cz - hw, cx + hw, y + h, cz - hw + t, 'wood');
    w.B(cx - hw, y, cz + hw - t, cx + hw, y + h, cz + hw, 'wood');
    const far = sx > 0 ? cx - hw : cx + hw - t, near = sx > 0 ? cx + hw - t : cx - hw;
    w.B(far, y, cz - hw, far + t, y + h, cz + hw, 'wood');
    w.B(near, y, cz - hw, near + t, y + h, cz + 0.3, 'wood');      // gap at z cz+0.3 .. cz+1.5 for the stairs
    // roof
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) w.C(cx + dx * (hw - 0.1), P, cz + dz * (hw - 0.1), 0.1, 2.4, 0.1, 'wood', { collide: false });
    w.B(cx - hw - 0.2, P + 2.4, cz - hw - 0.2, cx + hw + 0.2, P + 2.55, cz + hw + 0.2, 'metal');
    w.B(cx - hw - 0.15, P + 2.55, cz - hw - 0.15, cx + hw + 0.15, P + 2.7, cz + hw + 0.15, 'snow', SNOW);
    // stairs along x up to the gap
    w.stairs(sx > 0 ? cx + hw + run : cx - hw - run, cz + 0.9, sx > 0 ? 'w' : 'e', 1.1, P);
    // searchlight
    w.C(cx, P, cz - hw + 0.5, 0.5, 1.3, 0.5, 'metal', { collide: false });
    w.C(cx, P + 1.3, cz - hw + 0.5, 0.6, 0.45, 0.7, 'paint', { color: '#2a2d2e', collide: false });
    w.C(cx, P + 1.36, cz - hw + 0.13, 0.46, 0.34, 0.04, 'lamp', { collide: false }); Dr.glow(cx, P + 1.5, cz - hw + 0.05, '#ffe6b8', true);
    Dr.drift(cx, 0, cz, 2.6, 2.6, 0.3);
    if (loot) w.lootAt(loot, cx - sx * 0.8, P, cz - 0.4, PI / 2);
    w.pois.push({ x: cx + sx * (hw + run + 2), z: cz + 0.9 });
  };
  tower(-102, -102, 1, 'military');
  tower(102, -102, -1, null);
  tower(-102, 102, 1, 'weaponbox');
  tower(102, 102, -1, 'crate');
}

function gatehouse(w, K, Dr) {
  const cx = 9, cz = 102;
  w.shell(cx - 2.5, cz - 2.5, cx + 2.5, cz + 2.5, 0, 2.8, { style: 'booth', mat: 'concrete', t: 0.2, roofMat: 'concreteDark', ops: { w: [D(cz + 1, 1.0, 2.1)], n: [WIN(cx, 2.4, 1.0, 2.0)], s: [WIN(cx, 2.4, 1.0, 2.0)] } });
  w.B(cx - 2.7, 3.1, cz - 2.7, cx + 2.7, 3.24, cz + 2.7, 'snow', SNOW);
  K.desk(cx + 1.2, 0, cz - 1.6, false, 1); K.chair(cx + 1.2, 0, cz - 0.6, PI);
  w.lootAt('jacket', cx + 1.6, 0, cz + 1.8, 0.4); w.lootAt('weaponbox', cx - 1.4, 0, cz - 1.9); w.lootAt('filing', cx + 2.0, 0, cz + 0.2, -PI / 2);
  Dr.sign('守衛所', '入構者は必ず停止', cx - 2.615, 2.45, cz + 1, 'w', 1.2, 'dark');
  // barrier arm + jersey barriers + guard post
  w.B(-5.26, 1.2, 105.94, -5.14, 6.2, 106.06, 'paint', { color: '#c03030', collide: false });   // barrier arm, raised
  w.C(-5.2, 0, 106, 0.4, 1.2, 0.4, 'paint', { color: '#c8c8c0' });
  for (const [bx, bz] of [[-9, 94], [-6, 90], [3, 88], [7, 94]]) { K.as('barrier', 0, bx, 0, bz, 2.2, 0.9, 0.7, () => w.C(bx, 0, bz, 2.2, 0.9, 0.7, 'concrete')); w.C(bx, 0.9, bz, 2.1, 0.07, 0.6, 'snow', SNOW); }
  K.bags(-9.5, 84.5, -6.5, 85.2, 1.1); K.bags(-9.5, 85.2, -8.8, 87.5, 1.1);
  w.vehicle(-11, 100, PI / 2, 'truck');
  Dr.drift(-11, 0, 101.6, 4, 1.4, 0.35, 0); Dr.drift(9, 0, 98.6, 2.6, 1.0, 0.3, 0);
}

function vehicleHall(w, K, Dr) {
  const x0 = 44, x1 = 80, z0 = 12, z1 = 36, h = 7;
  const big = (at) => ({ at, w: 7, y0: 0, y1: 5.2 });
  w.shell(x0, z0, x1, z1, 0, h, {
    style: 'hall', mat: 'metal', roofMat: 'metal', t: 0.3, floorMat: w.props.on ? 'slab' : 'floor',
    ops: { s: [big(52), big(68), D(60, 1.3)], n: [WIN(50, 3, 4.6, 6.0), WIN(62, 3, 4.6, 6.0), WIN(74, 3, 4.6, 6.0), D(70, 1.3)], w: [D(24, 1.4), WIN(18, 3, 4.6, 6.0), WIN(30, 3, 4.6, 6.0)], e: [WIN(24, 4, 4.6, 6.0)] },
  });
  w.B(x0 - 0.2, h + 0.3, z0 - 0.2, x1 + 0.2, h + 0.42, z1 + 0.2, 'snow', SNOW);
  Dr.sign('車両整備棟', 'MOTOR POOL', 58.95, 6.0, z1 + 0.165, 's', 4.0, 'dark');
  w.vehicle(52, 26, 0, 'truck'); w.vehicle(68, 25, 0, 'apc');
  // inspection bay + workbenches + tyres + crane beam
  w.B(60, 0.03, 15, 64, 0.04, 22, 'hazard', { collide: false, uvs: 0.5 });
  for (const bx of [55, 58]) K.as('workbench', 0, bx, 0, 13.2, 2.4, 1.18, 0.8, () => { w.C(bx, 0, 13.2, 2.4, 0.9, 0.8, 'wood'); w.C(bx, 0.9, 12.85, 2.4, 1.0, 0.06, 'paint', { collide: false, color: '#4a5258' }); });
  w.lootAt('toolbox', 55.2, 0.9, 13.2); w.lootAt('toolbox', 58.4, 0.9, 13.3);
  w.look('tyre', () => { for (let i = 0; i < 4; i++) Dr.cyl(78.6, i * 0.32, 14 + (i % 2) * 0.1, 0.45, 0.3, '#151515', 'y', 12); w.B(78.1, 0, 13.5, 79.1, 1.28, 14.6, 'paint', { visible: false }); }, (place) => { for (let i = 0; i < 4; i++) place('tyre', 78.6 + (i % 2) * 0.05, i * 0.30, 14 + (i % 2) * 0.1, i * 1.7, { s: [1.24, 1.5, 1.24] }); });
  w.note([x0 + 0.3, 6.28, 24], [x1 - 0.3, 6.28, 24], 0.25);
  w.look(['crane_beam', 'crane_hoist'], () => { w.B(x0 + 0.3, 6.1, 23.7, x1 - 0.3, 6.5, 24.3, 'paint', { collide: false, color: '#c8a020' }); w.C(61, 5.2, 24, 0.5, 0.9, 0.5, 'paint', { collide: false, color: '#2a2e30' }); }, (place) => { K.into(place, 'crane_beam', 0, 62, 6.0, 24, 35.4, 0.57, 0.5, { rep: true }); place('crane_hoist', 61, 6.57, 24, 0, {}); });
  K.drum(65.5, 0, 13.3, '#35506a'); K.drum(66.3, 0, 13.4, '#7a3a2a'); K.drum(65.9, 0, 14.1, '#35506a');
  w.B(57, 0.03, 27, 60, 0.036, 31, 'paint', { collide: false, color: '#1c1c1e' });   // oil stain
  K.rack(72, 13.0, 6, 0, 2.6);
  w.lootAt('crate', 73, shelfY(w), 13.0); w.lootAt('crate', 78.6, 0, 33.6, 0.3); w.lootAt('toolbox', 75.5, 0, 34.8);
  // office corner (NW)
  w.shell(44.3, 12.3, 50, 18, 0, 3, { style: 'site', mat: 'concrete', t: 0.15, roofMat: 'concreteDark', floor: false, ops: { e: [D(15.5, 1.0, 2.1)], s: [WIN(47, 2, 1.0, 2.0)] } });
  K.desk(46.5, 0, 13.2); w.lootAt('computer', 46.0, 0.75, 13.1); w.lootAt('filing', 49.3, 0, 17.55, PI);
  if (!w.props.on) { Dr.drift(52, 0, 35.2, 3.2, 1.6, 0.3, 0); Dr.drift(68, 0, 35.4, 3.0, 1.4, 0.3, 0); }   // (画質 中・高: src/maps/blanket-yards.js)
  Dr.driftLine('x', z0 - 0.9, x0, x1, 0, 1.6, 0.45);
  motorPoolWork(w);
  w.pois.push({ x: 60, z: 30 }, { x: 62, z: 18 });
}

/** Height of the middle board of K.rack (2.6 m high): the modelled shelf, or the plain one of low quality and phones. */
function shelfY(w) { return w.props.on && w.props.has('shelf') ? 1.29 : 1.15; }

function warehouse(w, K, Dr) {
  const GAP = [-79.2, -33.4, -75.6, -30.2];      // where a sheet of the roof came down
  const x0 = -92, x1 = -64, z0 = -50, z1 = -28;
  if (w.props.on) (w.skyHoles ||= []).push(GAP);
  w.shell(x0, z0, x1, z1, 0, 7, {
    style: 'goods', mat: 'brick', roofMat: 'metal', t: 0.3, floorMat: w.props.on ? 'slab' : 'floor', hole: w.props.on ? GAP : null,
    ops: { s: [{ at: -80, w: 6, y0: 0, y1: 5 }, D(-70, 1.3)], e: [D(-44, 1.3), WIN(-36, 3, 4.4, 5.8)], n: [WIN(-86, 3, 4.4, 5.8), WIN(-72, 3, 4.4, 5.8)], w: [WIN(-39, 3, 4.4, 5.8)] },
  });
  for (const r of w.props.on ? around([x0 - 0.2, z0 - 0.2, x1 + 0.2, z1 + 0.2], GAP) : [[x0 - 0.2, z0 - 0.2, x1 + 0.2, z1 + 0.2]]) w.B(r[0], 7.3, r[1], r[2], 7.42, r[3], 'snow', SNOW); if (w.props.on) Dr.drift(-77.3, 0.04, -31.6, 2.2, 1.9, 0.34, 0.3);
  Dr.sign('資材倉庫', 'WAREHOUSE 2', -80, 5.8, z1 + 0.165, 's', 3.6, 'dark');
  K.rack(-90, -46, 8, 0, 2.6); K.rack(-77, -46, 8, 0, 2.6); K.rack(-90, -40, 8, 0, 2.6); K.rack(-77, -40, 8, 0, 2.6);
  w.lootAt('crate', -88, shelfY(w), -46); w.lootAt('crate', -73, shelfY(w), -40); w.lootAt('weaponbox', -90.8, 0, -33, PI / 2);
  w.lootAt('crate', -66, 0, -48.6); w.lootAt('toolbox', -84.5, shelfY(w), -40);
  for (let i = 0; i < 6; i++) { const px = -70 + (i % 3) * 1.4, pz = -33 + Math.floor(i / 3) * 1.4, ph = 0.14 + (i % 2) * 0.7; w.look(['pallet', 'load_boxes', 'load_wrap'], () => w.C(px, 0, pz, 1.2, ph, 1.2, 'wood'), (place) => { K.into(place, 'pallet', 0, px, 0, pz, 1.2, 0.14, 1.2); if (i % 2) K.into(place, i % 4 === 1 ? 'load_boxes' : 'load_wrap', 0, px, 0.14, pz, 1.1, 0.7, 1.1); }); }
  w.vehicle(-80, -33, 0, 'forklift');
  w.B(-83, 0.03, -29.5, -77, 0.036, -28.2, 'hazard', { collide: false, uvs: 0.5 });
  Dr.drift(-80, 0, -28.6, 3.4, 1.8, 0.25, 0); Dr.driftLine('x', z0 - 0.9, x0, x1, 0, 1.8, 0.5); Dr.driftLine('z', x0 - 0.9, z0, z1, 0, 1.6, 0.4);
  w.pois.push({ x: -78, z: -36 }, { x: -80, z: -24 });
}

// ---- extra loot (later pass): 金庫 + 書類棚 / PC / ロッカー / 医療ケース / 工具箱 / 箱, spread over every floor and the outbuildings.
// [floor level y, ...[type, x, z, rot?, height above the floor (desk / bench top)?]] — positions checked against the collision boxes.
const EXTRA_LOOT = [
  [0, /* 1F警備 */ ['safe', -29.1, -16.6, PI], ['filing', -25.85, -16.6, PI], ['computer', -25.35, -20.2, 0, 0.75]],
  [0, /* 1F事務 */ ['filing', -6.5, -18.95, -PI / 2], ['jacket', -6.45, -26.7, -PI / 2], ['computer', -10.1, -27.95, PI, 0.75]],
  [0, /* 1F食堂 */ ['crate', 6.5, -28.45, PI / 2], ['crate', 19.5, -30.7, -PI / 2]],
  [0, /* 1F備品 */ ['crate', 20.5, -26.7, PI / 2], ['toolbox', 29.65, -31.65]],
  [0, /* 1F実験A */ ['filing', -18.15, -36.5, PI], ['crate', -26.65, -36.5, PI], ['medcase', -17.9, -44.35, PI, 0.91]],
  [0, /* 1F実験B */ ['jacket', 13.9, -36.45, PI], ['medcase', 23.4, -43.6, PI, 0.91], ['toolbox', 14.15, -44.35, PI, 0.91]],
  [0, /* 1F廊下 */ ['crate', 29.5, -35.5], ['jacket', -33.75, -32.45, PI]],
  [L_B1, /* B1駐車 */ ['jacket', -32.25, -38.1, PI / 2], ['crate', -7.5, -51.4]],
  [L_B1, /* B1駐車S */ ['crate', -35.4, -28.6, PI / 2]],
  [L_B1, /* B1発電 */ ['toolbox', 10.1, -51.55]],
  [L_B1, /* B1倉庫 */ ['crate', 10.85, -16.6, PI], ['medcase', 17.6, -21.6, -PI / 2]],
  [L_B1, /* B1ボイラー */ ['safe', 33.15, -29.75], ['toolbox', 24.9, -16.45, PI]],
  [L_2F, /* 2F執務 */ ['filing', -23.6, -31.5], ['filing', -8.1, -31.5], ['jacket', -18.1, -31.55], ['computer', -22.35, -27.45, -PI / 2, 0.75], ['computer', -26.85, -27.45, 0, 0.75]],
  [L_2F, /* 2F会議 */ ['filing', 2.65, -31.5]],
  [L_2F, /* 2F通信 */ ['safe', 35.4, -30.2, -PI / 2], ['filing', 25.65, -31.5], ['toolbox', 32.15, -31.65]],
  [L_2F, /* 2F医務 */ ['medcase', -25.15, -36.4, PI], ['filing', -16.4, -36.5, PI], ['jacket', -19.65, -51.45]],
  [L_2F, /* 2F廊下 */ ['crate', -5.25, -32.5, PI]],
  [L_2F, /* 2F休憩 */ ['jacket', 19.55, -26.45, -PI / 2]],
  [L_RF, /* 屋上W */ ['crate', -29, -50, 3.61], ['toolbox', -14.25, -49.25, 2.78]],
  [L_RF, /* 屋上E */ ['military', 13.5, -33.25, 3.28], ['toolbox', 28, -30.5, 5.41]],
  [0, /* 整備事務 */ ['safe', 46.9, 17.6, PI]],
  [0, /* 整備棟 */ ['crate', 57.25, 35.45, PI], ['toolbox', 79.6, 26.5, -PI / 2], ['jacket', 79.5, 15, -PI / 2]],
  [0, /* 倉庫 */ ['crate', -65.45, -28.55, PI], ['toolbox', -64.4, -39.95, -PI / 2], ['jacket', -74.95, -49.5]],
  [0, /* 変電所 */ ['safe', 90.15, -41.5, PI], ['jacket', 92.9, -41.45, PI]],
  [0, /* 宿舎 */ ['jacket', -67.5, -87.95, PI / 2], ['crate', -67.45, -92.2, PI / 2]],
  [0, /* 検疫指揮 */ ['safe', -68.3, 84.1, PI], ['medcase', -62.8, 82.7, -PI / 2]],
  [0, /* 検疫 */ ['medcase', -69.2, 64.75, PI / 2]],
  [0, /* 北庭 */ ['crate', -24.25, -92.5, 4.98], ['crate', -31.25, -91, 1.45]],
  [0, /* 南駐車 */ ['jacket', -58.5, 6.75, 0.54], ['toolbox', -48.25, -0.75, 5.08]],
  [0, /* 資材庭 */ ['crate', 97.5, 86.25, 2.94]],
];

function containerYard(w, Dr) {
  const colors = ['#8a2d22', '#22508a', '#2f6b3a', '#b0641e', '#6b6b6b', '#7a2f5a', '#3a6b7a', '#9a8a3a'];
  const R = w.rnd;
  const cap = (x, z, len, y) => { w.B(x - len / 2 + 0.05, y, z - 1.17, x + len / 2 - 0.05, y + 0.1, z + 1.17, 'snow', SNOW); };
  for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) {
    const x = -94 + col * 14 + (R() - 0.5) * 1.2, z = -8 + row * 11;
    if (R() < 0.12) continue;
    const len = R() < 0.55 ? 12.2 : 6.1, open = R() < 0.3;
    w.container(x, z, 'x', len, colors[Math.floor(R() * colors.length)], 0, open);
    let top = [x, len, 2.6];
    if (open) w.lootAt(R() < 0.3 ? 'weaponbox' : 'crate', x - len / 2 + 1.0, 0.06, z, R() * 0.4);
    else if (R() < 0.5) { const x2 = x + (R() - 0.5) * 0.6, l2 = len > 7 && R() < 0.5 ? 6.1 : len; w.container(x2, z, 'x', l2, colors[Math.floor(R() * colors.length)], 2.6); if (l2 < len) cap(x, z, len, 2.6); top = [x2, l2, 5.2]; }
    cap(top[0], z, top[1], top[2]);
    Dr.drift(x, 0, z - 1.5, len * 0.4, 0.9, 0.3, 0);
  }
  w.lootAt('crate', -101, 0, 6, 0.3);
  Dr.sign('コンテナ置場', 'YARD C', -86.9, 2.0, -15.2, 's', 2.4, 'dark'); w.C(-86.9, 0, -15.3, 0.12, 2.4, 0.12, 'metal'); w.C(-86.9, 1.65, -15.25, 2.5, 0.7, 0.04, 'paint', { collide: false, color: '#1e2428' });
}

function dormitory(w, K, Dr) {
  const x0 = -92, x1 = -68, z0 = -98, z1 = -86, h1 = 3.4, y2 = 3.7;
  w.shell(x0, z0, x1, z1, 0, h1, { mat: 'brick', roof: false, t: 0.3, ops: { s: [D(-74, 1.3), WIN(-88), WIN(-80)], n: [WIN(-88), WIN(-80), WIN(-72)], w: [WIN(-92)], e: [D(-90, 1.2)] } });
  w.wall('x', -91, x0, x1, 0, h1, 0.15, 'wallp', [D(-88, 1.0), D(-80, 1.0), D(-72, 1.0)], { ...IWC, uvs: WUV });
  w.wall('z', -84, z0, -91, 0, h1, 0.15, 'wallp', [], { ...IWC, uvs: WUV }); w.wall('z', -76, z0, -91, 0, h1, 0.15, 'wallp', [], { ...IWC, uvs: WUV });
  w.B(x0 - 0.15, h1, z0 - 0.15, x1 + 0.15, y2, z1 + 0.15, 'concreteDark');
  w.shell(x0, z0, x1, z1, y2, 3.0, { rooms: [[-92, -98, -84, -91, 'bunk'], [-84, -98, -76, -91, 'bunk'], [-76, -98, -68, -91, 'bunk'], [-92, -91, -68, -86, 'ward']].map(([a, b, c, d, style]) => ({ x0: a + 0.1, z0: b + 0.1, x1: c - 0.1, z1: d - 0.1, style, base: -0.008 })), mat: 'brick', floor: false, t: 0.3, roofMat: 'concreteDark', ops: { s: [D(-89, 1.2), WIN(-80), WIN(-72)], n: [WIN(-88), WIN(-80), WIN(-72)], e: [WIN(-92)], w: [WIN(-92)] } });
  w.wall('x', -91, x0, x1, y2, 3.0, 0.15, 'paint', [D(-88, 1.0), D(-80, 1.0), D(-72, 1.0)], IWC);
  w.wall('z', -84, z0, -91, y2, 3.0, 0.15, 'paint', [], IWC); w.wall('z', -76, z0, -91, y2, 3.0, 0.15, 'paint', [], IWC);
  w.B(x0 - 0.2, y2 + 3.3, z0 - 0.2, x1 + 0.2, y2 + 3.42, z1 + 0.2, 'snow', SNOW);
  if (w.props.on) (w.rooms ||= []).push(...[[-92, -98, -84, -91, 'bunk'], [-84, -98, -76, -91, 'break'], [-76, -98, -68, -91, 'bunk'], [-92, -91, -68, -86, 'ward']].map(([a, b, c, d, style]) => ({ x0: a + 0.1, z0: b + 0.1, x1: c - 0.1, z1: d - 0.1, y0: 0, h: h1, style })));
  else for (const lx of [-88, -80, -72]) K.light(lx, -94.5, 0, h1 - 0.02);
  // balcony + external stairs (east → west)
  w.B(x0, h1, z1, -84, y2, z1 + 1.6, 'concreteDark');
  w.B(x0, y2, z1 + 1.5, -84, y2 + 1.0, z1 + 1.6, 'paint', { color: '#5a5f55' });
  w.B(x0, y2, z1, x0 + 0.1, y2 + 1.0, z1 + 1.6, 'paint', { color: '#5a5f55' });
  w.stairs(-84 + Math.ceil(y2 / 0.24) * 0.32, z1 + 0.8, 'w', 1.2, y2);
  Dr.sign('職員宿舎', 'DORMITORY', -74, 3.22, z1 + 0.165, 's', 1.6, 'dark');
  // beds, lockers, loot
  for (const [bx, y] of [[-90, 0], [-82, 0], [-74, 0], [-90, y2], [-82, y2], [-74, y2]]) { K.as('cot', 1, bx, y, -96.6, 2.0, 0.52, 0.95, () => { w.C(bx, y, -96.6, 2.0, 0.5, 1.0, 'paint', { color: '#5a5f52' }); w.C(bx - 0.7, y + 0.5, -96.6, 0.5, 0.1, 0.8, 'paint', { color: '#d8d8cc', collide: false }); }); K.as('locker', 0, bx + 2.6, y, -97.4, 1.0, 1.9, 0.6, () => w.C(bx + 2.6, y, -97.4, 1.0, 1.9, 0.6, 'paint', { color: '#4a5560' }), { tint: '#7d8a94' }); }
  w.lootAt('jacket', -90, 0.5, -96.6, 0.3); w.lootAt('jacket', -74, 0.5, -96.6, 1.0); w.lootAt('medcase', -86.5, 0, -92.0);
  w.lootAt('jacket', -82, y2 + 0.5, -96.6, 0.6); w.lootAt('filing', -69, y2, -96.8); w.lootAt('safe', -77.0, y2, -97.2);
  w.lootAt('crate', -90.6, 0, -88.0); w.lootAt('jacket', -70, y2, -88.2, 2.0);
  Dr.driftLine('x', z0 - 0.9, x0, x1, 0, 1.6, 0.45); Dr.drift(-74, 0, z1 + 0.8, 1.6, 1.0, 0.22, 0);
}

function substation(w, K, M, Dr) {
  const x0 = 66, x1 = 96, z0 = -66, z1 = -38;
  fenceLine(w, 'x', z0, x0, x1); fenceLine(w, 'x', z1, x0, x1);
  fenceLine(w, 'z', x0, z0, z1, [{ at: -52, w: 4 }]); fenceLine(w, 'z', x1, z0, z1);
  Dr.sign('変電所', '高電圧 危険 — 感電注意', x0 - 0.05, 1.9, -47, 'w', 1.8, 'warn'); Dr.sign('高電圧', '危険', 80, 1.9, z1 + 0.05, 's', 1.2, 'warn');
  for (const tx of [74, 82, 90]) {
    if (w.props.has('transformer')) { K.as('transformer', 0, tx, 0.2, -60, 3, 3.6, 2.8, () => w.C(tx, 0, -60, 3, 2.6, 2.4, 'paint', { color: '#6a706a' })); w.C(tx, 0, -60, 3.4, 0.25, 2.8, 'concreteDark', { collide: false }); continue; }
    w.C(tx, 0, -60, 3, 2.6, 2.4, 'paint', { color: '#6a706a' }); w.C(tx, 2.6, -60, 2.9, 0.1, 2.3, 'snow', SNOW);
    for (let f = -1.2; f <= 1.2; f += 0.4) w.C(tx + f, 0.2, -58.65, 0.08, 2.0, 0.3, 'paint', { color: '#5a605a', collide: false });
    for (const ix of [-0.8, 0, 0.8]) { Dr.cyl(tx + ix, 2.6, -60, 0.1, 1.0, '#8a5a3a', 'y', 8); Dr.cyl(tx + ix, 3.0, -60, 0.16, 0.06, '#8a5a3a', 'y', 8); Dr.cyl(tx + ix, 3.3, -60, 0.16, 0.06, '#8a5a3a', 'y', 8); }
    w.C(tx, 0, -60, 3.4, 0.25, 2.8, 'concreteDark', { collide: false });
  }
  for (const gx of [70, 86, 94]) { Dr.cyl(gx, 0, -63.5, 0.12, 6.5, '#5a6066', 'y', 8); w.C(gx, 0, -63.5, 0.26, 2, 0.26, 'metal', { visible: false }); }
  w.B(69.5, 6.3, -63.6, 94.5, 6.45, -63.4, 'metal', { collide: false }); K.pipe('x', 70, 94, -60, 3.62, 0.03, '#2a2c2c');
  w.shell(84, -48, 94, -41, 0, 3, { style: 'relayroom', mat: 'concrete', t: 0.25, roofMat: 'concreteDark', ops: { w: [D(-44.5, 1.1, 2.2)], s: [WIN(89, 2, 1.0, 2.0)] } });
  w.B(83.8, 3.3, -48.2, 94.2, 3.42, -40.8, 'snow', SNOW);
  K.desk(91.5, 0, -47); w.lootAt('computer', 91.0, 0.75, -47.1); w.lootAt('filing', 93.4, 0, -44.5, -PI / 2); w.lootAt('toolbox', 85.2, 0, -47.3);
  K.as('powerpanel', 2, 86.5, 0, -41.6, 2.4, 1.9, 0.5, () => { w.C(86.5, 0, -41.6, 2.4, 1.9, 0.5, 'paint', { color: '#59605a' }); for (const y of [0.7, 1.3]) w.C(86.5, y, -41.87, 2.0, 0.05, 0.02, 'led', { collide: false }); }, { rep: true });
  // water tower
  const tx = 56, tz = -88;
  for (const [dx, dz] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) w.C(tx + dx, 0, tz + dz, 0.4, 14, 0.4, 'metal');
  for (const y of [4, 9]) { w.B(tx - 2.4, y, tz - 2.45, tx + 2.4, y + 0.15, tz - 2.35, 'metal', { collide: false }); w.B(tx - 2.4, y, tz + 2.35, tx + 2.4, y + 0.15, tz + 2.45, 'metal', { collide: false }); w.B(tx - 2.45, y, tz - 2.4, tx - 2.35, y + 0.15, tz + 2.4, 'metal', { collide: false }); w.B(tx + 2.35, y, tz - 2.4, tx + 2.45, y + 0.15, tz + 2.4, 'metal', { collide: false }); }
  if (!dressTank(w, Dr, tx, 14, tz, 4.2, 5)) {
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 5, 24), M.tank);
  tank.position.set(tx, 16.5, tz); tank.castShadow = true; w.objects.add(tank);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(4.3, 1.4, 24), M.snowI); cap.position.set(tx, 19.7, tz); w.objects.add(cap); }
  w.B(tx - 3, 14, tz - 3, tx + 3, 19, tz + 3, 'metal', { visible: false });
  Dr.cyl(tx, 0, tz, 0.25, 14, '#6c7274', 'y', 8); w.C(tx, 0, tz, 0.5, 2.2, 0.5, 'metal', { visible: false }); Dr.drift(tx, 0, tz, 3.4, 3.4, 0.35);
  Dr.driftLine('x', z0 - 0.8, x0, x1, 0, 1.4, 0.35);
}

function quarantineCamp(w, K, Dr) {
  const cx = -74, cz = 74;
  const bag = (a, b, c, d) => { K.bags(a, b, c, d, 1.15); w.B(a + 0.08, 1.15, b + 0.08, c - 0.08, 1.21, d - 0.08, 'snow', SNOW); };
  bag(cx - 18, cz - 18, cx - 3, cz - 17); bag(cx + 3, cz - 18, cx + 18, cz - 17); bag(cx - 18, cz + 17, cx + 18, cz + 18);
  bag(cx - 18, cz - 18, cx - 17, cz + 18); bag(cx + 17, cz - 18, cx + 18, cz - 3); bag(cx + 17, cz + 3, cx + 18, cz + 18);
  const tent = (x, z, tw, td) => {
    w.model('tent', x, 0, z, 0, () => { w.shell(x - tw / 2, z - td / 2, x + tw / 2, z + td / 2, 0, 2.5, { mat: 'tarp', roofMat: 'tarp', t: 0.06, ops: { s: [{ at: x, w: 1.6, y0: 0, y1: 2.0 }] }, floor: false, roofT: 0.08 });
    w.B(x - tw / 2 - 0.2, 2.58, z - 0.2, x + tw / 2 + 0.2, 3.1, z + 0.2, 'tarp'); }, { s: [tw / 7, 1, td / 5] });
    if (!w.props.has('tent')) { w.B(x - tw / 2 - 0.1, 3.1, z - 0.16, x + tw / 2 + 0.1, 3.17, z + 0.16, 'snow', SNOW); w.B(x - tw / 2 + 0.2, 2.58, z - td / 2 + 0.2, x + tw / 2 - 0.2, 2.64, z - 0.3, 'snow', SNOW); }   // (the model carries its own snow)
    w.B(x - tw / 2 + 0.3, 0.005, z - td / 2 + 0.3, x + tw / 2 - 0.3, 0.03, z + td / 2 - 0.3, w.props.on ? 'board' : 'wood', { collide: false, color: w.props.on ? '#77705f' : '#ffffff' });   // duckboard floor
    (w.rooms ||= []).push(w.props.has('tent') ? { x0: x - tw / 2, z0: z - td / 2, x1: x + tw / 2, z1: z + td / 2, y0: 0, h: 2.72, tent: true } : { x0: x - 2.4, z0: z - 2.4, x1: x + 2.4, z1: z + 2.4, y0: 0, h: 2.45 });
  };
  tent(cx - 9, cz - 9, 7, 5); tent(cx + 8, cz - 9, 7, 5); tent(cx - 9, cz + 8, 7, 5); tent(cx + 8, cz + 8, 7, 5);
  for (const [bx, bz] of [[cx - 11.5, cz - 8], [cx - 6.5, cz - 8], [cx - 11.5, cz + 9.2]]) K.as('cot', 0, bx, 0, bz, 0.9, 0.52, 2.0, () => { w.C(bx, 0, bz, 0.9, 0.5, 2.0, 'paint', { color: '#c9ccc6' }); w.C(bx, 0.5, bz, 0.86, 0.06, 1.9, 'paint', { collide: false, color: '#7f9aa0' }); });   // cots
  w.lootAt('medcase', cx - 11, 0, cz - 10.6); w.lootAt('medcase', cx - 7, 0, cz - 10.8); w.lootAt('military', cx + 8, 0, cz - 10.6);
  w.lootAt('medcase', cx - 9, 0, cz + 6.7); w.lootAt('military', cx + 9.5, 0, cz + 6.8, 0.2); w.lootAt('weaponbox', cx + 6.2, 0, cz + 7.0, 0.1);
  // 指揮所: map table and radio · 第一病棟: drips by the cots · store tent: relief goods that were never handed out
  K.as('longtable', 1, cx + 5.2, 0, cz + 8.2, 0.8, 0.75, 1.9, () => w.C(cx + 5.2, 0, cz + 8.2, 0.8, 0.75, 1.9, 'wood'));
  K.as('load_boxes', 0, cx + 5.6, 0, cz - 10.4, 1.2, 1.1, 1.1, () => w.C(cx + 5.6, 0, cz - 10.4, 1.2, 1.1, 1.1, 'wood')); K.as('load_wrap', 1, cx + 10.5, 0, cz - 10.4, 1.1, 0.8, 1.2, () => w.C(cx + 10.5, 0, cz - 10.4, 1.1, 0.8, 1.2, 'wood'));
  if (w.props.on) for (const [n, x, y, z, yaw] of [['fieldradio', 5.15, 0.75, 7.8, PI / 2], ['files', 5.2, 0.75, 8.6, 1.4], ['foldchair', 5.2, 0, 9.75, PI], ['duffel', 10.4, 0, 10.1, 0.05],
    ['ivstand', -12.15, 0, -7.2, 0], ['ivstand', -5.85, 0, -7.2, 0], ['blankets', -9.0, 0, -11.1, 0], ['foldchair', -10.4, 0, -8.6, 2.0], ['trashbag', -12.0, 0, -10.9, 0.5], ['waterpack', -8.2, 0, -11.1, 0.1],
    ['ivstand', -12.15, 0, 8.4, 0], ['bedroll', -6.4, 0, 8.6, 0.06], ['bedroll', -7.4, 0, 8.9, -0.08], ['blankets', -10.4, 0, 5.95, 0], ['trashbag', -5.95, 0, 6.0, 1.0], ['stretcher', -6.0, 0, 7.6, 0],
    ['waterpack', 11.0, 0, -8.3, PI / 2], ['waterpack', 11.0, 0, -7.6, PI / 2], ['blankets', 11.05, 0, -9.05, PI / 2], ['boxes_open', 5.1, 0, -7.45, PI / 2]]) if (w.props.has(n)) w.props.add(n, cx + x, 0.03 + y, cz + z, yaw);
  w.solid('suitrack', cx + 8.05, 0.03, cz + 5.98, 0);   // what one wore to go in
  for (const [bx, bz] of [[cx - 1, cz], [cx + 1.5, cz + 0.6]]) K.drum(bx, 0, bz, '#c8a020');
  w.C(cx + 0.2, 0, cz - 1.6, 0.9, 0.5, 0.9, 'rust', { noNav: true }); Dr.rubble(cx + 0.2, 0.5, cz - 1.6, 0.3, 6, 0.1);   // fire barrel pit
  Dr.sign('検疫区画', '許可なき立入を禁ず', cx - 3.6, 1.7, cz - 18.02, 'n', 1.8, 'red'); w.C(cx - 3.6, 0, cz - 17.9, 0.1, 2.1, 0.1, 'metal', { collide: false });
  Dr.sign('第一病棟', 'WARD 1', cx - 9, 2.2, cz - 6.44, 's', 1.2, 'green'); Dr.sign('指揮所', 'COMMAND', cx + 8, 2.2, cz + 10.56, 's', 1.2, 'dark');
  w.container(cx + 24, cz + 10, 'z', 12.2, '#d8d8d0', 0, true); w.B(cx + 22.83, 2.6, cz + 3.95, cx + 25.17, 2.7, cz + 16.05, 'snow', SNOW);
  w.lootAt('medcase', cx + 24, 0.06, cz + 5.5);
  w.vehicle(cx + 26, cz - 8, 0, 'truck');
  Dr.driftLine('x', cz - 18.9, cx - 18, cx - 3, 0, 1.4, 0.35); Dr.driftLine('x', cz - 18.9, cx + 3, cx + 18, 0, 1.4, 0.35); Dr.driftLine('z', cx - 18.9, cz - 18, cz + 18, 0, 1.4, 0.35);
}

function northYard(w, K, M, Dr) {
  for (const [x, z, r, h] of [[-30, -84, 5, 8], [-14, -86, 4, 7]]) {
    if (!dressTank(w, Dr, x, 0, z, r, h)) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 28), M.tank);
    m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true; w.objects.add(m);
    const top = new THREE.Mesh(new THREE.ConeGeometry(r * 1.02, 1.0, 28), M.snowI); top.position.set(x, h + 0.5, z); w.objects.add(top); }
    const s = r * 0.86;
    w.B(x - s, 0, z - s * 0.5, x + s, h, z + s * 0.5, 'metal', { visible: false });
    w.B(x - s * 0.5, 0, z - s, x + s * 0.5, h, z + s, 'metal', { visible: false }); w.late(() => w.disc(x, z, r, 0, h, 'metal', { noNav: true }));
    Dr.cyl(x, 0, z, r + 0.25, 0.3, '#5a5c58', 'y', w.props.on ? 56 : 28); Dr.cyl(x, h * 0.45, z, r + 0.04, 0.12, w.props.on ? '#74342c' : '#8a2a22', 'y', w.props.on ? 56 : 28);
    K.pipe('y', x + r + 0.15, z, h, 0.2, 0.06, '#6c7274');
    Dr.drift(x, 0, z - r - 0.8, r * 0.9, 1.4, 0.4, 0);
  }
  Dr.sign('燃料', '火気厳禁', -30, 2.4, -78.92, 's', 2.0, 'red'); Dr.sign('燃料', '火気厳禁', -14, 2.4, -81.92, 's', 1.6, 'red');
  // transfer pumps under the pipe rack: suction from each tank, delivery up to the rack
  for (const [px, tz, dx] of [[-34.6, -80.6, 1], [-10.6, -83.4, -1]]) {
    w.C(px, 0, -77.7, 2.1, 0.12, 1.2, 'concrete');
    if (w.props.has('oilpump') && w.props.has('gatevalve')) {
      const sx = px + dx * 1.32, vx = px + dx * 0.55, vz = -77.7 + dx * 0.17, pc = '#5f6864', st = (x, z, h) => { w.C(x, 0, z, 0.24, 0.02, 0.24, 'metal', { collide: false }); w.C(x, 0.02, z, 0.07, h - 0.02, 0.07, 'metal', { collide: false }); w.C(x, h - 0.02, z, 0.22, 0.03, 0.10, 'metal', { collide: false }); };
      w.C(px, 0.12, -77.7, 1.8, 0.95, 0.66, 'metal', { visible: false }); w.props.add('oilpump', px, 0.12, -77.7, dx > 0 ? 0 : PI);
      Dr.cyl(Math.min(px + dx * 0.80, sx), 0.54, -77.7, 0.09, 0.52, pc, 'x', 16); K.pipe('z', tz, -77.7, sx, 0.54, 0.09, pc); Dr.cyl(sx, 0.54, -77.78, 0.115, 0.16, pc, 'z', 16);   // suction: a run on stands with its gate valve, an elbow to the pump
      w.props.add('gatevalve', sx, 0.54, -78.9, PI / 2); st(sx, -78.35, 0.45); st(sx, -79.5, 0.45);
      K.pipe('y', vx, vz, 2.63, 1.15, 0.075, pc); K.pipe('z', vz, -73.95, vx, 3.78, 0.075, pc); Dr.cyl(vx - 0.03, 2.2, vz, 0.12, 0.06, '#4a504e', 'x', 14); Dr.cyl(vx, 1.75, vz, 0.13, 0.03, '#4a504e', 'y', 16); Dr.cyl(vx, 1.79, vz, 0.13, 0.03, '#4a504e', 'y', 16);
      Dr.cyl(vx, 3.72, vz, 0.10, 0.14, pc, 'y', 14); continue;
    }
    w.C(px, 0.12, -77.7, 1.6, 0.75, 0.6, 'metal', { visible: false });
    w.C(px, 0.12, -77.7, 1.6, 0.10, 0.5, 'metal', { collide: false }); for (const fx of [-0.5, -0.05]) w.C(px - dx * fx, 0.22, -77.7, 0.10, 0.12, 0.36, 'metal', { collide: false });   // base frame, feet of the motor
    Dr.cyl(px + dx * 0.05 - 0.36, 0.56, -77.7, 0.21, 0.72, '#4f6a5c', 'x', 20); for (let k = 0; k < 7; k++) Dr.cyl(px + dx * 0.05 - 0.30 + k * 0.095, 0.56, -77.7, 0.235, 0.02, '#465f53', 'x', 20);   // finned motor
    Dr.cyl(px + dx * 0.55 - 0.11, 0.54, -77.7, 0.30, 0.22, '#5d6f86', 'x', 24); Dr.cyl(px - dx * 0.40 - 0.09, 0.56, -77.7, 0.09, 0.18, '#b0722a', 'x', 12); w.C(px + dx * 0.02, 0.77, -77.7, 0.24, 0.13, 0.2, 'metal', { collide: false });   // volute, coupling, terminal box
    K.pipe('z', tz, -78.0, px + dx * 0.55, 0.42, 0.09, '#6c7274'); K.pipe('y', px - dx * 0.6, -77.7, 3.3, 0.5, 0.075, '#6c7274'); K.pipe('z', -77.7, -73.95, px - dx * 0.6, 3.78, 0.075, '#6c7274'); K.pipe('y', px + dx * 0.55, -79.2, 0.32, 0.42, 0.03, '#6c7274'); Dr.cyl(px + dx * 0.55, 0.74, -79.2, 0.16, 0.025, '#8a2a22', 'y', 14);
  }
  // containment bund around the tanks (low wall = cover)
  w.B(-38, 0, -76.6, -24, 0.7, -76.2, 'concrete'); w.B(-18, 0, -76.6, -7, 0.7, -76.2, 'concrete'); w.B(-38, 0, -93, -37.6, 0.7, -76.6, 'concrete'); w.B(-7.4, 0, -93, -7, 0.7, -80, 'concrete');
  // pipe rack
  for (let x = -40; x <= 10; x += 6) w.C(x, 0, -74, 0.3, 3.2, 0.3, 'rust');
  w.B(-40, 3.2, -74.4, 10, 3.5, -73.6, 'rust', { collide: false });
  for (const dz of [-0.25, 0.05, 0.3]) K.pipe('x', -40, 10, -74 + dz, 3.62, 0.11, dz > 0.2 ? '#8a6a2a' : '#6c7274');
  w.B(-40, 3.72, -74.4, 10, 3.8, -73.6, 'snow', SNOW);
  // ventilation shafts above the tunnel
  w.C(23, 0, -86, 3, 2.4, 3, 'concrete'); w.C(23, 2.4, -86, 2.6, 0.12, 2.6, 'rust', { collide: false }); w.C(23, 2.52, -86, 2.5, 0.1, 2.5, 'snow', SNOW);
  for (const y of [0.9, 1.3, 1.7]) w.C(23, y, -84.48, 2.2, 0.16, 0.03, 'paint', { collide: false, color: '#2a2e30' });
  w.C(23, 0, -98, 2, 1.6, 2, 'concrete'); w.C(23, 1.6, -98, 1.9, 0.1, 1.9, 'snow', SNOW);
  Dr.sign('換気塔', '地下搬出トンネル', 23, 2.05, -84.46, 's', 1.4, 'blue');
  // generator trailer, containers
  K.as('genset', 1, 0, 0, -80, 2.4, 2.9, 5, () => w.C(0, 0, -80, 2.4, 2.2, 5, 'paint', { color: '#4a5a3a' }), { tint: '#8d9a78' }); w.C(0, 2.2, -80, 2.3, 0.1, 4.9, 'snow', SNOW);
  w.lootAt('toolbox', 1.8, 0, -77.0, PI / 2);
  w.container(30, -92, 'z', 12.2, '#22508a', 0, false); w.container(30, -92, 'z', 6.1, '#8a2d22', 2.6, false);
  w.B(28.83, 5.2, -95, 31.17, 5.3, -89, 'snow', SNOW); w.B(28.83, 2.6, -98.05, 31.17, 2.7, -95.1, 'snow', SNOW); w.B(28.83, 2.6, -88.9, 31.17, 2.7, -85.95, 'snow', SNOW);
  w.container(30, -76, 'z', 6.1, '#2f6b3a', 0, true); w.B(28.83, 2.6, -79, 31.17, 2.7, -73, 'snow', SNOW); w.lootAt('crate', 30, 0.06, -74.5, 0.2);
  w.lootAt('crate', -21, 0, -78.5, 0.4);
}

function southYard(w, K, M, Dr) {
  // parking lot cars (frozen in)
  for (const [x, z, a] of [[-56.5, 1, 'z'], [-50.5, 1.5, 'z'], [-41.5, 1, 'z'], [-53.5, -8, 'z'], [-44, -9, 'x']]) K.car(x, 0, z, a, w.rnd() < 0.2 ? 'van' : 'car', null, true);
  w.lootAt('jacket', -48, 0, -5.5, 1.2);
  Dr.sign('職員駐車場', 'STAFF PARKING', -60.2, 1.9, 1, 'e', 1.8, 'blue'); w.C(-60.3, 0, 1, 0.1, 2.2, 0.1, 'metal');
  // retaining walls along the ramp, guard hut and barrier at the top
  for (const x of [RAMP.x0, RAMP.x1]) w.B(x - 0.2, L_B1, RAMP.z0, x + 0.2, 0.95, RAMP.z1, 'concrete');
  w.B(RAMP.x0 - 0.2, 0.95, RAMP.z0, RAMP.x0 + 0.2, 1.05, RAMP.z1, 'paint', { color: '#c8a020', collide: false });
  w.B(RAMP.x1 - 0.2, 0.95, RAMP.z0, RAMP.x1 + 0.2, 1.05, RAMP.z1, 'paint', { color: '#c8a020', collide: false });
  w.shell(-22.6, 7.2, -20.2, 9.8, 0, 2.5, { style: 'booth', mat: 'metal', roofMat: 'metal', t: 0.1, ops: { w: [D(8.5, 0.9, 2.0)], s: [WIN(-21.4, 1.4, 1.0, 1.9)], n: [WIN(-21.4, 1.4, 1.0, 1.9)] } });
  w.B(-22.9, 2.8, 6.9, -19.9, 2.9, 10.1, 'snow', SNOW);
  w.C(-23.5, 0, 6.6, 0.3, 1.1, 0.3, 'hazard', { uvs: 1 }); w.B(-23.56, 1.1, 6.54, -23.44, 4.8, 6.66, 'paint', { collide: false, color: '#c03030' });   // barrier arm, raised
  Dr.sign('地下駐車場', '徐行', -22.665, 1.9, 7.65, 'w', 0.8, 'blue');
  Dr.drift(-33.2, 0, 0, 1.2, 5, 0.3, 0); Dr.drift(-22.8, 0, -4, 1.2, 4, 0.3, 0);
  // sheds
  const shed = (cx, cz, door, l1, l2) => {
    w.shell(cx - 3, cz - 2.5, cx + 3, cz + 2.5, 0, 2.8, { style: 'shed', mat: 'metal', roofMat: 'rust', t: 0.15, ops: door });
    w.B(cx - 3.3, 3.1, cz - 2.8, cx + 3.3, 3.22, cz + 2.8, 'snow', SNOW);
    w.lootAt(l1, cx - 2.2, 0, cz - 1.7); if (l2) w.lootAt(l2, cx + 2.0, 0, cz - 1.6);
    Dr.driftLine('x', cz - 3.2, cx - 3, cx + 3, 0, 1.2, 0.35);
  };
  shed(24, 74, { s: [D(24, 1.2)] }, 'crate', 'toolbox');
  shed(-24, 80, { s: [D(-24, 1.2)] }, 'toolbox', 'jacket');
  // material yard SE
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const h = 0.9 + ((i + j) % 2) * 0.6; w.look(['pipestack', 'planks'], () => w.C(64 + i * 8, 0, 62 + j * 14, 6, h, 2.2, 'rust'), (place) => { for (let v = 0; v < Math.round(h / 0.3); v++) for (const s of [-1, 1]) K.into(place, 'pipestack', v % 2 ? 2 : 0, 64 + i * 8, v * h / Math.round(h / 0.3), 62 + j * 14 + s * 0.55, 6, h / Math.round(h / 0.3), 1.08, { rep: true }); }); w.C(64 + i * 8, h, 62 + j * 14, 5.8, 0.09, 2.0, 'snow', SNOW); }
  for (const [sx, sz] of [[86, 66], [90, 72], [84, 90]]) {
    K.as('spool', 0, sx, 0, sz, 2.3, 2.3, 1.3, () => { Dr.cyl(sx, 1.1, sz - 0.6, 1.1, 1.2, '#8a6a46', 'z', 16); Dr.cyl(sx, 1.1, sz - 0.66, 1.25, 0.08, '#6a5036', 'z', 16); Dr.cyl(sx, 1.1, sz + 0.58, 1.25, 0.08, '#6a5036', 'z', 16);
    w.B(sx - 1.0, 0, sz - 0.6, sx + 1.0, 2.1, sz + 0.6, 'wood', { visible: false }); });
    Dr.drift(sx, 0, sz, 1.6, 1.2, 0.3);
  }
  w.container(72, 94, 'x', 12.2, '#9a8a3a', 0, true); w.B(65.95, 2.6, 92.83, 78.05, 2.7, 95.17, 'snow', SNOW); w.lootAt('crate', 67.5, 0.06, 94, 0.1);
  w.container(92, 84, 'z', 6.1, '#6b6b6b', 0, false); w.B(90.83, 2.6, 81, 93.17, 2.7, 87, 'snow', SNOW);
  w.lootAt('toolbox', 66, 1.5, 76); w.lootAt('crate', 78.8, 0, 58.6, 0.2);
  // sandbag positions / barriers along the main road
  for (const [x, z] of [[-14, 58], [14, 66], [-10, 30], [12, 24]]) { K.bags(x - 2, z - 0.5, x + 2, z + 0.5, 1.1); w.B(x - 1.9, 1.1, z - 0.4, x + 1.9, 1.16, z + 0.4, 'snow', SNOW); }
  // crashed helicopter wreck (cover): fuselage, broken tail boom, rotor blades in the snow
  w.C(-30, 0, 54, 2.4, 2.0, 7, 'paint', { color: '#3c4436' }); w.C(-30, 2.0, 54, 2.2, 0.12, 6.6, 'snow', SNOW);
  w.C(-30, -0.06, 62.5, 0.7, 0.8, 5, 'paint', { color: '#3c4436' }); w.C(-30, 0.74, 62.5, 0.6, 0.08, 4.8, 'snow', SNOW);   // the boom broke off and lies in the snow
 
  w.C(-30, 1.2, 50.45, 2.0, 0.7, 0.06, 'paint', { collide: false, color: '#16191a' }); w.C(-30.2, 0.7, 64.8, 0.12, 1.5, 0.8, 'paint', { collide: false, color: '#3c4436' });
  w.B(-35.5, 0.02, 52.6, -31.3, 0.12, 52.95, 'paint', { collide: false, color: '#1a1c1c' }); w.B(-28.7, 0.02, 55.2, -24.2, 0.12, 55.55, 'paint', { collide: false, color: '#1a1c1c' });
  w.B(-33, 0.01, 49, -27, 0.03, 60, 'paint', { collide: false, color: '#2a2a28' });   // scorched ground
  Dr.rubble(-30, 0, 56, 5, 26, 0.14); Dr.drift(-31.6, 0, 55, 0.9, 3.4, 0.4, 0);
  w.lootAt('military', -28.2, 0, 52.0, PI / 2);
}

function scatter(w, K, Dr) {
  const R = mulberry32(4242);
  const free = (x, z, r) => { for (const b of w.phys.near(x, z, r)) if (b.y1 > 0.1) return false; return true; };
  const roadish = (x, z) => (Math.abs(x) < 6 && z > -20) || (z > 38 && z < 50) || (x > -52 && x < -42) || (x > 32 && x < 42) || (z > -66 && z < -56);
  const nearB = (x, z, m = 4) => inR({ x0: MB.x0 - m, x1: MB.x1 + m + 3, z0: MB.z0 - m, z1: MB.z1 + m }, x, z);
  let placed = 0;
  for (let i = 0; i < 500 && placed < 70; i++) {
    const x = (R() * 2 - 1) * (F_HALF - 6), z = (R() * 2 - 1) * (F_HALF - 6);
    if (facilityHeight(x, z) !== 0 || nearB(x, z) || inR({ x0: -36, x1: -18, z0: -20, z1: 16 }, x, z)) continue;
    if (!free(x, z, 3.2) || (roadish(x, z) && R() < 0.7)) continue;
    const k = R();
    if (k < 0.3) { const a = R() < 0.5; K.as('barrier', a ? 0 : 1, x, 0, z, a ? 2.2 : 0.65, 0.85, a ? 0.65 : 2.2, () => w.C(x, 0, z, a ? 2.2 : 0.65, 0.85, a ? 0.65 : 2.2, 'concrete')); w.C(x, 0.85, z, a ? 2.1 : 0.55, 0.07, a ? 0.55 : 2.1, 'snow', SNOW); }
    else if (k < 0.5) { K.drum(x, 0, z, ['#2a4a6a', '#6a2a2a', '#3a4a2a', '#555555'][Math.floor(R() * 4)]); if (R() < 0.5) K.drum(x + 0.7, 0, z + 0.2, '#6a2a2a'); }
    else if (k < 0.66) {
      const n = 1 + Math.floor(R() * 4);
      for (let j = 0; j < n; j++) K.as('pallet', 0, x, j * 0.15, z, 1.2, 0.145, 1.0, () => w.C(x, j * 0.15, z, 1.2, 0.14, 1.0, 'wood', { collide: j === n - 1 }));
      if (n > 1) w.B(x - 0.6, 0, z - 0.5, x + 0.6, n * 0.15, z + 0.5, 'wood', { visible: false });
      w.C(x, n * 0.15, z, 1.1, 0.06, 0.9, 'snow', SNOW);
    } else if (k < 0.78) K.car(x, 0, z, R() < 0.5 ? 'x' : 'z', R() < 0.75 ? 'car' : 'van', null, true);
    else if (k < 0.9) { K.as(w.hash(x, z) < 0.4 ? 'shipcrate_mil' : 'shipcrate', Math.floor(w.hash(z, x) * 4), x, 0, z, 1.2, 1.2, 1.2, () => w.C(x, 0, z, 1.2, 1.2, 1.2, 'wood')); w.C(x, 1.2, z, 1.1, 0.08, 1.1, 'snow', SNOW); if (R() < 0.45) w.lootAt('crate', x + 0.95, 0, z); }
    else { w.look(['block', 'chunk_a'], () => w.B(x - 1.6, 0, z - 0.9, x + 1.6, 0.7, z + 0.9, 'concrete'), (place) => { K.into(place, 'block', 0, x, 0, z - 0.45, 3.2, 0.7, 0.88, { rep: true }); K.into(place, 'block', 0, x + 0.05, 0, z + 0.45, 3.1, 0.68, 0.88, { rep: true }); }); w.B(x - 1.55, 0.7, z - 0.85, x + 1.55, 0.82, z + 0.85, 'snow', SNOW); }   // snow-covered slab
    if (R() < 0.6) Dr.drift(x + (R() - 0.5), 0, z - 1.0 - R() * 0.6, 1.4 + R(), 0.9 + R() * 0.5, 0.3);
    placed++;
  }
  // open-ground snow drifts (soft, visual) — elongated along the prevailing wind
  for (let i = 0, n = 0; i < 900 && n < 170; i++) {
    const x = (R() * 2 - 1) * (F_HALF - 3), z = (R() * 2 - 1) * (F_HALF - 3);
    if (facilityHeight(x, z) !== 0 || nearB(x, z, 1) || roadish(x, z) || !free(x, z, 1.2)) continue;
    Dr.drift(x, 0, z, 1.5 + R() * 3.5, 0.8 + R() * 1.6, 0.14 + R() * 0.3, 0.25 + (R() - 0.5) * 0.5); n++;
  }
}

function forest(w) {
  const R = mulberry32(99);
  const nz = createNoise2D(5151);
  const pts = [];
  for (let i = 0; i < 700; i++) {
    const a = R() * PI * 2, r = F_HALF + 8 + R() * 70;
    let x = Math.cos(a) * r * 1.25, z = Math.sin(a) * r * 1.25;
    { const q = Math.max(Math.abs(x), Math.abs(z)); if (q > 226) { const s = (190 + 36 * w.hash(x, z, 9)) / q; x *= s; z *= s; } }      // (the ground ends at 230 m)
    const m = Math.max(Math.abs(x), Math.abs(z));
    if (m < F_HALF + 7) continue;
    const k = clamp((m - F_HALF - 5) / 12, 0, 1);
    pts.push([x, z, 0.8 + R() * 0.8, Math.max(-0.3, (m - F_HALF - 5) * 0.3 + nz(x * 0.03, z * 0.03) * 2.5 * k)]);
  }
  if (dressForest(w, pts)) return;
  const trunk = new THREE.CylinderGeometry(0.15, 0.3, 4, 6); trunk.translate(0, 2, 0);
  const crown = new THREE.ConeGeometry(2.0, 7.5, 7); crown.translate(0, 6.8, 0);
  const tI = new THREE.InstancedMesh(trunk, new THREE.MeshStandardMaterial({ color: '#3a2e24', roughness: 1 }), pts.length);
  const cI = new THREE.InstancedMesh(crown, new THREE.MeshStandardMaterial({ color: '#33402f', roughness: 1, flatShading: true }), pts.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  pts.forEach(([x, z, sc, gy], i) => {
    q.setFromAxisAngle(up, R() * 6);
    s.set(sc, sc * (0.9 + R() * 0.4), sc); v.set(x, gy - 0.2, z);
    m.compose(v, q, s); tI.setMatrixAt(i, m); cI.setMatrixAt(i, m);
    cI.setColorAt(i, new THREE.Color().setHSL(0.3 + R() * 0.06, 0.12 + R() * 0.08, 0.2 + R() * 0.12));
  });
  tI.castShadow = cI.castShadow = true; cI.receiveShadow = true;
  w.objects.add(tI, cI);
}

// ============================================================ runtime: power switch, shutter, heli pickup
const fmtC = (n) => '₵' + Math.round(n).toLocaleString('ja-JP');

/** Remove `amount` of carried cash (rig, pockets, backpack, secure + nested). */
function takeCash(profile, amount) {
  const stacks = [];
  const walk = (g) => { for (const it of g.items) { if (it.id === 'cash') stacks.push({ it, g }); if (it.grid) walk(it.grid); } };
  for (const g of profile.carryGrids()) if (g) walk(g);
  const total = stacks.reduce((s, x) => s + x.it.count, 0);
  if (total < amount) return { ok: false, total };
  let left = amount;
  for (const { it, g } of stacks) {
    const k = Math.min(it.count, left);
    it.count -= k; left -= k;
    if (it.count <= 0) g.remove(it);
    if (left <= 0) break;
  }
  return { ok: true, total };
}
function carriedCash(profile) {
  let n = 0;
  const walk = (g) => { for (const it of g.items) { if (it.id === 'cash') n += it.count; if (it.grid) walk(it.grid); } };
  for (const g of profile.carryGrids()) if (g) walk(g);
  return n;
}

export class FacilityRuntime {
  constructor(w, M) {
    this.w = w; this.M = M; this.game = null;
    this.interactables = [];
    this.powered = false; this.shutterK = 0;
    this.heliState = 'idle'; this.heliT = 0;
    this.exPower = null; this.exHeli = null;
    this.t = 0;
  }

  // ---------------- build-time pieces
  addPowerSwitch(x, y, z) {
    const w = this.w;
    w.B(x - 0.7, y + 0.8, z, x + 0.7, y + 2.2, z + 0.25, 'paint', { color: '#5a5f55', collide: false });
    w.B(x - 0.5, y + 2.3, z, x + 0.5, y + 2.55, z + 0.05, 'paint', { color: '#c8a020', collide: false });
    const g = new THREE.Group(); g.position.set(x, y, z + 0.26); w.objects.add(g);
    const dark = new THREE.MeshStandardMaterial({ color: '#202225', roughness: 0.5, metalness: 0.6 });
    const pivot = new THREE.Group(); pivot.position.set(0.2, 1.5, 0); g.add(pivot);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), dark); lever.position.y = 0.22; pivot.add(lever);
    const knob = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.12), new THREE.MeshStandardMaterial({ color: '#b02a2a', roughness: 0.5 })); knob.position.y = 0.48; pivot.add(knob);
    this.led = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2a1a').multiplyScalar(3), toneMapped: false });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.03), this.led); led.position.set(-0.35, 1.85, 0.01); g.add(led);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.25), new THREE.MeshStandardMaterial({ map: labelTex('非常電源', 'EMERGENCY POWER'), roughness: 0.7 }));
    label.position.set(0, 2.05, 0.01); g.add(label);
    this.lever = pivot;
    this.interactables.push({ kind: 'power', pos: new THREE.Vector3(x, y + 1.5, z + 0.35), title: '非常電源スイッチ' });
  }

  addShutter(cx, y, z, width) {
    const h = WH;
    const tex = canvasTexture(128, (c, W, H) => {
      c.fillStyle = '#8f958f'; c.fillRect(0, 0, W, H);
      for (let yy = 0; yy < H; yy += 8) { c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, yy + 6, W, 2); c.fillStyle = 'rgba(255,255,255,0.1)'; c.fillRect(0, yy, W, 1); }
      for (let i = 0; i < 14; i++) { c.fillStyle = `rgba(110,60,30,${Math.random() * 0.3})`; c.fillRect(Math.random() * W, Math.random() * H, 3 + Math.random() * 14, 3 + Math.random() * 24); }
    });
    tex.repeat.set(2, 2);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, h, 0.12), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.5 }));
    mesh.position.set(cx, y + h / 2, z); mesh.castShadow = mesh.receiveShadow = true;
    this.w.objects.add(mesh);
    this.w.B(cx - width / 2 - 0.1, y + h - 0.35, z - 0.35, cx + width / 2 + 0.1, y + h, z + 0.05, 'paint', { color: '#2a2d2e', collide: false });   // housing
    this.shutter = { mesh, y, h, box: this.w.phys.addBox(cx - width / 2, y, z - 0.08, cx + width / 2, y + h, z + 0.08, 'metal'), y0: y, y1: y + h };
  }

  addHeliRadio(x, y, z) {
    const w = this.w;
    w.C(x, y, z, 1.2, 1.15, 0.6, 'paint', { color: '#4a5a4a' });
    w.C(x, y + 1.15, z + 0.05, 1.0, 0.5, 0.1, 'paint', { color: '#1d2022', collide: false });
    w.C(x + 0.45, y + 1.15, z - 0.15, 0.05, 1.6, 0.05, 'metal', { collide: false });
    this.radioLed = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb020').multiplyScalar(2.5), toneMapped: false });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.02), this.radioLed); led.position.set(x - 0.35, y + 1.45, z + 0.11); w.objects.add(led);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.22), new THREE.MeshStandardMaterial({ map: labelTex('回収ヘリ無線', 'PICKUP RADIO'), roughness: 0.7 }));
    label.position.set(x, y + 0.85, z + 0.305); w.objects.add(label);
    this.interactables.push({ kind: 'heli', pos: new THREE.Vector3(x, y + 1.0, z + 0.4), title: '回収ヘリ無線' });
    // helicopter (hidden until called)
    const H = new THREE.Group(), m = this.M;
    const part = (geo, mat, px, py, pz) => { const me = new THREE.Mesh(geo, mat); me.position.set(px, py, pz); me.castShadow = true; H.add(me); return me; };
    part(new THREE.BoxGeometry(2.2, 2.0, 5.2), m.heli, 0, 1.6, 0);
    part(new THREE.BoxGeometry(2.0, 1.3, 1.4), m.glass, 0, 1.9, -3.0);
    part(new THREE.BoxGeometry(0.5, 0.6, 5.5), m.heli, 0, 2.1, 5.2);
    part(new THREE.BoxGeometry(0.15, 1.6, 0.9), m.heli, 0, 2.8, 7.7);
    for (const sx of [-1, 1]) part(new THREE.BoxGeometry(0.12, 0.12, 4.4), m.heliDark, sx * 1.1, 0.1, -0.3);
    part(new THREE.BoxGeometry(0.4, 0.5, 0.4), m.heliDark, 0, 2.85, 0);
    this.rotor = part(new THREE.BoxGeometry(11, 0.06, 0.35), m.heliDark, 0, 3.15, 0);
    this.rotor2 = part(new THREE.BoxGeometry(0.35, 0.06, 11), m.heliDark, 0, 3.16, 0);
    this.tailRotor = part(new THREE.BoxGeometry(0.06, 1.8, 0.2), m.heliDark, 0.2, 2.8, 7.8);
    H.visible = false; H.rotation.y = 0.4;
    this.heli = H; this.padPos = new THREE.Vector3(0, L_RF, -34);
    w.objects.add(H);
    this.padBeacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color('#40ff70').multiplyScalar(4), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
    this.padBeacon.position.set(0, L_RF + 0.4, -34); this.padBeacon.scale.setScalar(4); this.padBeacon.visible = false;
    w.objects.add(this.padBeacon);
  }

  beaconAt(x, y, z) {
    const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color('#ff3020').multiplyScalar(4), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
    b.position.set(x, y, z); b.scale.setScalar(3.6); this.w.objects.add(b);
    this.w.beacon = b;   // World.update blinks it
  }

  signAt(x, y, z) {
    const tex = canvasTexture(128, (c, W, H) => {
      c.fillStyle = '#1e2428'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#c8a020'; c.fillRect(0, H - 10, W, 10);
      c.fillStyle = '#e6e2d6'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = 'bold 54px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'; c.fillText('北方第三研究所', W / 2, H * 0.36, W - 30);
      c.font = '26px "Bahnschrift", sans-serif'; c.fillStyle = '#9aa4a8'; c.fillText('NORTHERN RESEARCH SITE — RESTRICTED', W / 2, H * 0.72, W - 30);
    }, { w: 1024, h: 160 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.12), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
    m.position.set(x, y, z + 0.11); this.w.objects.add(m);
    this.w.B(x - 3.7, y - 0.62, z, x + 3.7, y + 0.62, z + 0.1, 'concreteDark', { collide: false });
    const g = m.clone(); g.position.set(0, 4.95, F_HALF - 0.31); g.rotation.y = PI; this.w.objects.add(g);   // same sign on the gate bridge (facing in)
  }

  // ---------------- raid lifecycle
  /** Reset state for a new raid and return the raid's extract list (2 normal + the 2 conditional ones). */
  start(game, sp) {
    this.game = game;
    this.powered = false; this.shutterK = 0; this.heliState = 'idle'; this.heliT = 0; this.t = 0;
    this.M.lamp.emissiveIntensity = 0.06;
    if (this.glowPower) this.glowPower.visible = false;   // floodlights / helipad lights (facility-kit.js)
    if (!this._shadowTrim) {   // thin dressing layers (snow caps, floor finishes, ceilings, glass) need no shadow pass
      this._shadowTrim = true;
      const flat = new Set(['snow', 'ceil', 'lino', 'carpet', 'pane', 'tankGlow', 'screen', 'hazard', 'lamp', 'lampRed', 'led', 'tile'].map((k) => this.M[k]));
      this.w.scene.traverse((o) => { if (o.isMesh && flat.has(o.material)) o.castShadow = false; });
    }
    if (this.lever) this.lever.rotation.x = 0.9;
    this.led?.color.set('#ff2a1a').multiplyScalar(3);
    this.radioLed?.color.set('#ffb020').multiplyScalar(2.5);
    if (this.shutter) { const S = this.shutter; S.mesh.scale.y = 1; S.mesh.position.y = S.y + S.h / 2; S.box.y0 = S.y0; S.box.y1 = S.y1; }
    if (this.heli) { this.heli.visible = false; this.padBeacon.visible = false; }
    const defs = this.w.extracts;
    const normal = defs.filter((e) => !e.cond);
    const far = shuffle(normal.filter((e) => Math.hypot(e.x - sp.x, e.z - sp.z) > 60));
    const pick = (far.length ? far : normal).slice(0, 2);
    this.exPower = { ...defs.find((e) => e.cond === 'power'), open: false, lockLabel: '要電源' };
    this.exHeli = { ...defs.find((e) => e.cond === 'heli'), open: false, lockLabel: `要請 ${fmtC(HELI_COST)}` };
    return [...pick.map((e) => ({ ...e, open: true })), this.exPower, this.exHeli];
  }

  /** F-interaction (called each frame from Game.updateRaid when no container/door is targeted). Returns prompt HTML. */
  interact(game, press) {
    const P = game.player, eye = P.eye, f = P.forward;
    let best = null, bs = Infinity;
    for (const o of this.interactables) {
      const dx = o.pos.x - eye.x, dy = o.pos.y - eye.y, dz = o.pos.z - eye.z;
      if (Math.abs(dx) > 3 || Math.abs(dz) > 3 || Math.abs(dy) > 2.5) continue;
      const d = Math.hypot(dx, dy, dz);
      if (d > 2.4) continue;
      const dot = (dx * f.x + dy * f.y + dz * f.z) / Math.max(d, 1e-3);
      if (dot < 0.55 && d > 1.0) continue;
      const s = d * (2 - dot);
      if (s < bs) { bs = s; best = o; }
    }
    if (!best) return '';
    if (best.kind === 'power') {
      if (this.powered) return `<span>非常電源 — 稼働中</span><em>（地下搬出トンネル${this.shutterK >= 1 ? '開放' : '開放中…'}）</em>`;
      if (press) this.powerOn();
      return `<kbd>F</kbd> 非常電源を復旧する<em>（地下搬出トンネルが開く・発電機の轟音が響く）</em>`;
    }
    if (best.kind === 'heli') {
      if (this.heliState === 'inbound') return `<span>回収ヘリ接近中</span><em>（到着まで ${Math.ceil(this.heliT)}秒）</em>`;
      if (this.heliState === 'waiting') return `<span>回収ヘリ待機中</span><em>（ヘリポートの円内で脱出 — 残り ${Math.ceil(this.heliT)}秒）</em>`;
      if (this.heliState === 'gone') return '<span>回収ヘリは離脱した</span><em>（再要請不可）</em>';
      const have = carriedCash(game.profile);
      if (press) this.callHeli();
      return `<kbd>F</kbd> 回収ヘリを要請する<em>（所持現金 ${fmtC(HELI_COST)} を支払う — 現在 ${fmtC(have)}・一度限り）</em>`;
    }
    return '';
  }

  powerOn() {
    const g = this.game;
    if (this.powered || !g) return;
    this.powered = true;
    const pos = this.interactables.find((o) => o.kind === 'power').pos;
    g.audio?.sfx('door', { pos, pitch: 0.6 });
    setTimeout(() => this.game?.state === 'raid' && this.game.audio?.sfx('shutter', { pos: this.shutter.mesh.position, volume: 0.9 }), 700);
    g.onNoise?.(pos, 75, g.player);      // the generators are loud
    g.hud?.toast('非常電源を復旧した — 地下搬出トンネルのシャッターが開く。発電機の轟音で周囲に気付かれた', 'warn');
    this.led?.color.set('#30ff60').multiplyScalar(3);
  }

  callHeli() {
    const g = this.game;
    if (!g || this.heliState !== 'idle') return;
    const r = takeCash(g.profile, HELI_COST);
    if (!r.ok) {
      g.audio?.sfx('keycard_deny', { pos: this.padPos });
      g.hud?.toast(`所持現金が足りない — 必要 ${fmtC(HELI_COST)}（所持 ${fmtC(r.total)}）`, 'warn');
      return;
    }
    g.onInvChange?.(); g.inv?.refresh?.();
    this.heliState = 'inbound'; this.heliT = 40;
    this.radioLed?.color.set('#30ff60').multiplyScalar(3);
    g.audio?.sfx('keycard_ok', { pos: this.padPos });
    g.hud?.toast(`回収ヘリを要請した（${fmtC(HELI_COST)}）— 40秒後に屋上ヘリポートへ到着、待機は90秒のみ`, 'good');
    g.hud?.showExtracts?.(6);
  }

  update(dt) {
    const g = this.game;
    if (!g || (g.state !== 'raid' && g.state !== 'dying')) return;
    this.t += dt;
    // shutter roll-up + lights
    if (this.powered && this.shutterK < 1) {
      this.shutterK = Math.min(1, this.shutterK + dt / 3.5);
      const S = this.shutter, k = 1 - (1 - this.shutterK) ** 3, s = 1 - 0.9 * k;
      S.mesh.scale.y = s; S.mesh.position.y = S.y + S.h - (S.h * s) / 2;
      this.M.lamp.emissiveIntensity = this.shutterK < 0.3 ? (Math.random() < 0.5 ? 1.4 : 0.1) : 1.4;
      if (this.glowPower) this.glowPower.visible = this.M.lamp.emissiveIntensity > 1;
      if (this.shutterK >= 1) {
        S.box.y0 = S.box.y1 = -99;          // collider out of the way
        if (this.exPower) { this.exPower.open = true; this.exPower.lockLabel = null; }
        g.hud?.toast('地下搬出トンネルが開放された — 脱出地点が有効になった', 'good');
        g.hud?.showExtracts?.(6);
      }
    }
    // helicopter
    const H = this.heli;
    if (H && this.heliState !== 'idle') {
      this.rotor.rotation.y += dt * 22; this.rotor2.rotation.y = this.rotor.rotation.y; this.tailRotor.rotation.x += dt * 30;
      if (this.heliState === 'inbound') {
        this.heliT -= dt;
        this.exHeli.lockLabel = `到着まで ${Math.max(0, Math.ceil(this.heliT))}秒`;
        const k = clamp(1 - this.heliT / 40, 0, 1), e = 1 - (1 - k) ** 2;
        H.visible = true;
        H.position.set(lerp(-160, this.padPos.x, e), lerp(70, this.padPos.y + 3.4, e), lerp(-150, this.padPos.z, e));
        H.rotation.y = 0.75 + (1 - e) * 0.3;
        if (this.heliT <= 0) {
          this.heliState = 'waiting'; this.heliT = 90;
          this.exHeli.open = true; this.exHeli.lockLabel = null;
          this.padBeacon.visible = true;
          g.hud?.toast('回収ヘリが屋上ヘリポートに到着 — 90秒以内に搭乗せよ', 'good');
          g.hud?.showExtracts?.(6);
        }
      } else if (this.heliState === 'waiting') {
        this.heliT -= dt;
        H.position.set(this.padPos.x, this.padPos.y + 3.4 + Math.sin(this.t * 1.7) * 0.12, this.padPos.z);
        this.padBeacon.material.opacity = Math.sin(this.t * 6) > 0 ? 1 : 0.25;
        if (this.heliT <= 0) {
          this.heliState = 'gone'; this.heliT = 0;
          this.exHeli.open = false; this.exHeli.lockLabel = '離脱済';
          this.padBeacon.visible = false;
          this.radioLed?.color.set('#ff2a1a').multiplyScalar(3);
          g.hud?.toast('回収ヘリが離脱した — 屋上からの脱出は不可能になった', 'warn');
          g.hud?.showExtracts?.(6);
        }
      } else if (this.heliState === 'gone' && H.visible) {
        this.heliT += dt;
        H.position.y += dt * (4 + this.heliT * 3); H.position.x += dt * this.heliT * 8; H.position.z -= dt * this.heliT * 6;
        if (this.heliT > 25) H.visible = false;
      }
    }
  }
}

function labelTex(jp, en) {
  return canvasTexture(128, (c, W, H) => {
    c.fillStyle = '#d9d4c4'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#a8322a'; c.fillRect(0, 0, W, 10); c.fillRect(0, H - 10, W, 10);
    c.fillStyle = '#1e1e1e'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 50px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'; c.fillText(jp, W / 2, H * 0.42, W - 24);
    c.font = '22px "Bahnschrift", sans-serif'; c.fillText(en, W / 2, H * 0.78, W - 24);
  }, { w: 512, h: 128 });
}

// ============================================================ tactical map data (src/map.js)
export const MAP_VIEW = {
  title: 'NORTHERN RESEARCH SITE — TACTICAL MAP',
  underground: true,
  grid: { start: -100, step: 50, count: 5 },
  areas: [
    ['研究棟', 0, -44], ['地下駐車場入口', -28, 10], ['車両整備棟', 62, 24], ['資材倉庫', -78, -39], ['コンテナ置場', -80, 12],
    ['職員宿舎', -80, -92], ['変電所', 81, -52], ['給水塔', 56, -96], ['検疫キャンプ', -74, 74], ['正門', 0, 98],
    ['燃料タンク', -22, -92], ['資材置場', 78, 80], ['駐車場', -48, -14], ['非常階段', 45, -31], ['壁の破孔', -24, -57],
  ],
  roads: [[-4, -16, 4, 114], [-104, 40, 104, 48], [-50, -64, -44, 40], [34, -64, 40, 40], [-50, -64, 40, -58], [-60, -12, -36, 14], [-36, 6, -24, 14], [44, 36, 80, 40], [-92, -26, -50, -20]],
  /** Extra overlay: ramp, tunnel, power switch & heli radio markers. mv = MapView. */
  drawExtra(c, mv, game) {
    const rx = (x) => mv.wx(x), rz = (z) => mv.wz(z);
    c.save();
    // tunnel (underground, dashed)
    c.strokeStyle = 'rgba(120,170,200,0.75)'; c.lineWidth = 1.5; c.setLineDash([5, 4]);
    c.strokeRect(rx(TUN.x0), rz(TUN.z0), rx(TUN.x1) - rx(TUN.x0), rz(TUN.z1) - rz(TUN.z0));
    c.strokeRect(rx(MB.x0), rz(MB.z0), rx(MB.x1) - rx(MB.x0), rz(MB.z1) - rz(MB.z0));
    c.setLineDash([]);
    // ramp hatch
    c.fillStyle = 'rgba(200,160,32,0.25)'; c.fillRect(rx(RAMP.x0), rz(RAMP.z0), rx(RAMP.x1) - rx(RAMP.x0), rz(RAMP.z1) - rz(RAMP.z0));
    c.restore();
    const rt = game.world.rt;
    c.font = '600 11px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
    for (const o of rt?.interactables || []) {
      const x = rx(o.pos.x), y = rz(o.pos.z);
      const on = o.kind === 'power' ? rt.powered : rt.heliState !== 'idle';
      c.fillStyle = 'rgba(0,0,0,0.7)'; c.beginPath(); c.arc(x, y, 8, 0, Math.PI * 2); c.fill();
      c.strokeStyle = on ? '#8fbf5f' : '#e0b050'; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, 8, 0, Math.PI * 2); c.stroke();
      c.fillStyle = on ? '#8fbf5f' : '#e0b050';
      if (o.kind === 'power') { c.beginPath(); c.moveTo(x + 1, y - 5); c.lineTo(x - 3, y + 1); c.lineTo(x, y + 1); c.lineTo(x - 1, y + 5); c.lineTo(x + 3, y - 1); c.lineTo(x, y - 1); c.closePath(); c.fill(); }
      else { c.fillRect(x - 4, y - 0.8, 8, 1.6); c.fillRect(x - 0.8, y - 4, 1.6, 8); }
      if (o.kind === 'power') mv.label(c, `非常電源（B1）${rt.powered ? '— 稼働中' : ''}`, x + 11, y - 6, on ? '#b8e08a' : '#e0c890');
    }
  },
};
