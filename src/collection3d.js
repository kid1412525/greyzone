// ============================================================
// GREYZONE — コレクションルーム (3D). A gallery hall behind the hideout room's east wall,
// entered through a doorway (x = 10, z ≈ −0.3). Built at build time from collection.js
// shelfList() and the melee item list, so displayable items / knives added later get a slot
// automatically and the hall grows (longer walls) to fit any count.
//   • display slots — one per displayable item (red loot, keycards…), four looks:
//       Lv0 bare dim plinth + dark silhouette + 「？」 plate
//       Lv1 painted plinth, simple stand, paper plate
//       Lv2 wood plinth with brass trim, glass case with brass edges, cool spot, engraved plate
//       Lv3 lacquer & gold pedestal, velvet back panel, glass dome / gold case, turntable,
//           warm spot with glow + sparkles, gold plaque with the date reached
//   • knife wall (end wall) — every melee weapon: owned ones as models, the rest as dark outlines
// Cheap: shared materials, one Kit merge for every static part, one plate atlas texture, one
// Points cloud for the sparkles, fake spotlights (additive cones / light pools), 1–2 real lights.
// hideout3d.js owns the camera, input and the collection-mode UI; this file owns the hall.
// ============================================================
import { hallColor } from './prestige.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ITEMS } from './items.js';
import { RARITY, rarityOf } from './rarity.js';
import { shelfList, shelfState, SHELF_GROUPS, SHELF_MAX, SHELF_STEPS } from './collection.js';
const haveText = (st) => `倉庫に ${st.have - st.haveCarry}個、持ち物に ${st.haveCarry}個（うち持ち帰り品 ${st.haveFir}個）`;
import { buildWeaponModel } from './weapons.js';
import { weaponModelsGen } from './weapon-models.js';
import { itemIcon } from './ui/icons.js';
import { whenPicture } from './ui/weapon-thumbs.js';
import './collection3d.css';

const PI = Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Hall placement (world). The doorway is cut into the hideout room's east wall (hideout3d.js). */
export const HALL = { x0: 10.3, zc: -0.3, half: 2.8, h: 3.2, door: [-0.95, 0.35], doorH: 2.35 };
const ZN = HALL.zc - HALL.half, ZS = HALL.zc + HALL.half;
const ENTRY = 1.1, END = 0.55, GAP = 0.34, MIN_L = 7.6, WIN = 4.5;   // metres: wall margins, gap between groups, window per camera stop
const ZI = 0.36;   // item centre: distance from the wall
const INFO_Y = 2.2;   // wall caption panel height (centre)
const GROUP_EN = { loot: 'TREASURES', key: 'KEYCARDS', other: 'OTHER', weapon: 'WEAPONS', armor: 'ARMOR', bag: 'BAGS' };
const LV_JP = ['未展示', '展示 Lv1', '展示 Lv2', '豪華展示 Lv3'];
const SHELF_CUM = SHELF_STEPS.reduce((a, n) => [...a, a[a.length - 1] + n], [0]);   // [0, 1, 3, 6]

export const fmtDate = (t) => {
  if (!t || t < 1e9) return '—';
  const d = new Date(t);
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const starsTxt = (lv) => '★'.repeat(lv) + '☆'.repeat(Math.max(0, SHELF_MAX - lv));
export const starsHTML = (lv) => `<span class="st">${'★'.repeat(lv)}<i>${'★'.repeat(Math.max(0, SHELF_MAX - lv))}</i></span>`;

/** Display width (metres along the wall) for an item. */
function slotW(d) {
  if ((d?.w || 1) >= 4 || d?.look === 'sword') return 1.3;
  return (d?.w || 1) * (d?.h || 1) <= 1 ? 0.88 : 1.02;
}

// ---------------------------------------------------------------- tiny geometry helpers
const SPH = (r = 1, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1), _up = new THREE.Vector3(0, 1, 0);
/** Push a local frame with a pitch (Kit.push only yaws). */
function pushRX(k, x, y, z, rx) {
  k.stack.push(k.top.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), _one)));
}
function colorAttr(g, col, fn) {
  const pos = g.attributes.position, a = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { const k = fn ? fn(i, pos) : 1; a[i * 3] = col.r * k; a[i * 3 + 1] = col.g * k; a[i * 3 + 2] = col.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

// ---------------------------------------------------------------- display models
// k: Kit in item space (base on y = 0, centred, front = +z) · m: material set · d: item def
// Keyed by item id, then by d.look, then by type; anything unknown gets a tinted plinth + icon card.
const LOOK = {
  bird(k, m, d) {   // 黄金の鴉像 — three-legged crow on a lacquer rock, facing +x
    const G = m.tint(d.color || '#d8a820', 0.26, 1);
    k.box(m.lacq, 0.28, 0.05, 0.16, 0, 0.025, 0); k.box(m.gold, 0.285, 0.008, 0.165, 0, 0.052, 0);
    k.put(SPH(1, 10, 8).scale(0.07, 0.04, 0.05), m.lacq, 0.02, 0.07, 0);
    for (const [x, z] of [[-0.012, -0.018], [0.012, 0.018], [0.03, 0]]) k.cyl(G, 0.0055, 0.08, x, 0.13, z, { seg: 6 });
    k.put(SPH(1, 16, 12).scale(0.105, 0.068, 0.058), G, 0, 0.215, 0, 0, 0, 0.32);
    k.put(SPH(0.046, 14, 10), G, 0.088, 0.28, 0);
    k.put(new THREE.ConeGeometry(0.016, 0.06, 8), G, 0.142, 0.272, 0, 0, 0, -PI / 2 - 0.18);
    for (const s of [-1, 1]) k.put(SPH(1, 12, 8).scale(0.095, 0.022, 0.05), G, -0.015, 0.245, s * 0.046, s * 0.4, 0, 0.36);
    k.box(G, 0.12, 0.014, 0.07, -0.13, 0.175, 0, 0, 0, 0.42);
    for (const s of [-1, 1]) k.sphere(m.gemR, 0.009, 0.118, 0.29, s * 0.031, 6);
  },
  mask(k, m, d) {   // 翡翠の能面 — jade Noh mask on a stand
    const J = m.tint(d.color || '#4aa88a', 0.2, 0.05);
    k.box(m.lacq, 0.2, 0.04, 0.12, 0, 0.02, 0); k.box(m.gold, 0.205, 0.006, 0.125, 0, 0.042, 0);
    k.cyl(m.gold, 0.008, 0.2, 0, 0.14, -0.035, { seg: 6 });
    k.box(m.lacq, 0.13, 0.014, 0.014, 0, 0.235, -0.035);
    k.put(SPH(1, 20, 16).scale(0.088, 0.118, 0.042), J, 0, 0.3, 0);
    for (const s of [-1, 1]) { k.box(m.black, 0.028, 0.009, 0.01, s * 0.031, 0.322, 0.035); k.put(SPH(1, 8, 6).scale(0.014, 0.006, 0.004), m.black, s * 0.032, 0.38, 0.03); }
    k.box(m.black, 0.032, 0.007, 0.01, 0, 0.255, 0.034);
    k.put(SPH(1, 8, 6).scale(0.006, 0.01, 0.005), m.gemB, 0.034, 0.297, 0.036);   // a tear
  },
  globe(k, m, d) {   // 天球儀 — brass armillary sphere
    const B = m.tint(d.color || '#b8923a', 0.3, 1);
    k.cyl(m.lacq, 0.095, 0.03, 0, 0.015, 0, { seg: 20 }); k.cyl(B, 0.078, 0.014, 0, 0.037, 0, { rt: 0.06, seg: 20 });
    k.cyl(B, 0.012, 0.13, 0, 0.105, 0, { seg: 8 }); k.sphere(B, 0.02, 0, 0.17, 0, 8);
    const R = (r, rx, ry, rz) => k.put(new THREE.TorusGeometry(r, 0.0058, 6, 44), B, 0, 0.3, 0, rx, ry, rz);
    R(0.13, 0, 0, 0); R(0.13, 0, PI / 2, 0); R(0.124, PI / 2, 0, 0); R(0.117, PI / 2 + 0.41, 0, 0); R(0.13, 0, PI / 4, 0);
    k.put(new THREE.CylinderGeometry(0.004, 0.004, 0.32, 6), B, 0, 0.3, 0, 0, 0, 0.41);
    k.sphere(m.gemB, 0.045, 0, 0.3, 0, 14);
  },
  sword(k, m, d) {   // 古刀 — katana and scabbard on a lacquer stand (blade toward +x)
    const S = m.tint(d.color || '#c8ccd2', 0.18, 0.95);
    k.box(m.lacq, 0.8, 0.035, 0.17, 0, 0.0175, 0); k.box(m.gold, 0.805, 0.006, 0.175, 0, 0.037, 0);
    for (const x of [-0.27, 0.27]) {
      k.box(m.lacq, 0.035, 0.27, 0.05, x, 0.17, -0.03);
      for (const y of [0.09, 0.19]) k.box(m.lacq, 0.035, 0.022, 0.07, x, y, 0.01);
      k.box(m.gold, 0.037, 0.01, 0.052, x, 0.305, -0.03);
    }
    k.push(0, 0.213, 0.025);
    k.box(S, 0.6, 0.026, 0.006, 0.12, 0, 0, 0, 0, 0.022);
    k.box(m.ivory, 0.58, 0.007, 0.0066, 0.12, -0.009, 0, 0, 0, 0.022);
    k.box(m.gold, 0.026, 0.03, 0.012, -0.195, 0, 0);
    k.cyl(m.black, 0.042, 0.008, -0.212, 0, 0, { axis: 'x', seg: 14 }); k.torus(m.gold, 0.04, 0.004, -0.216, 0, 0, 0, PI / 2);
    k.box(m.black, 0.21, 0.031, 0.024, -0.325, 0.001, 0);
    for (let i = 0; i < 6; i++) k.box(m.ivory, 0.012, 0.031, 0.025, -0.41 + i * 0.034, 0.001, 0, 0, 0, 0.5);
    k.box(m.gold, 0.014, 0.032, 0.026, -0.435, 0.001, 0);
    k.pop();
    k.box(m.lacq, 0.66, 0.032, 0.026, 0.05, 0.115, 0.025, 0, 0, 0.018); k.box(m.gold, 0.022, 0.034, 0.028, 0.385, 0.121, 0.025);
  },
  crown(k, m, d) {   // 宝冠 — on a velvet cushion
    const G = m.tint(d.color || '#e0b830', 0.2, 1);
    k.box(m.velvet, 0.27, 0.055, 0.27, 0, 0.0275, 0);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.sphere(m.gold, 0.012, x * 0.13, 0.03, z * 0.13, 6);
    k.sphere(m.velvet, 0.098, 0, 0.07, 0, 16, true);
    k.put(new THREE.CylinderGeometry(0.106, 0.1, 0.065, 30, 1, true), G, 0, 0.09, 0);
    k.torus(G, 0.1, 0.007, 0, 0.058, 0, PI / 2); k.torus(G, 0.106, 0.007, 0, 0.122, 0, PI / 2);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2, c = Math.cos(a), s = Math.sin(a);
      k.put(new THREE.ConeGeometry(0.014, 0.055, 6), G, c * 0.104, 0.15, s * 0.104);
      k.sphere(m.ivory, 0.008, c * 0.104, 0.18, s * 0.104, 6);
      k.sphere(i % 2 ? m.gemR : m.gemB, 0.012, c * 0.108, 0.09, s * 0.108, 8);
    }
    for (const ry of [0, PI / 2]) k.put(new THREE.TorusGeometry(0.1, 0.0065, 6, 18, PI), G, 0, 0.122, 0, 0, ry, 0);
    k.sphere(G, 0.02, 0, 0.235, 0, 10); k.box(G, 0.008, 0.045, 0.008, 0, 0.27, 0); k.box(G, 0.03, 0.008, 0.008, 0, 0.275, 0);
  },
  medal(k, m, d) {   // 勲章 — open presentation case standing on its lid
    const W = m.tint(d.color || '#e8e4d4', 0.3, 0.2);
    k.box(m.lacq, 0.2, 0.03, 0.12, 0, 0.015, 0.0);
    pushRX(k, 0, 0.03, -0.035, -0.3);
    k.box(m.lacq, 0.2, 0.27, 0.025, 0, 0.135, 0); k.box(m.velvet, 0.18, 0.25, 0.006, 0, 0.135, 0.0135);
    k.box(m.red, 0.05, 0.085, 0.004, 0, 0.19, 0.018); k.box(m.ivory, 0.014, 0.085, 0.0045, 0, 0.19, 0.0185);
    k.cyl(m.gold, 0.012, 0.014, 0, 0.145, 0.019, { axis: 'z', seg: 8 });
    k.cyl(W, 0.056, 0.008, 0, 0.09, 0.02, { axis: 'z', seg: 8 });
    k.cyl(m.gold, 0.05, 0.007, 0, 0.09, 0.022, { axis: 'z', seg: 8, ry: PI / 8 });
    k.cyl(W, 0.027, 0.01, 0, 0.09, 0.027, { axis: 'z', seg: 18 });
    k.cyl(m.gold, 0.016, 0.004, 0, 0.09, 0.033, { axis: 'z', seg: 12 });
    k.pop();
  },
  vase(k, m, d) {   // 青磁の壺 — celadon vase on a wooden stand
    const C = m.tint(d.color || '#8cc4b0', 0.14, 0.02, true);
    k.cyl(m.lacq, 0.1, 0.04, 0, 0.02, 0, { rt: 0.088, seg: 22 }); k.torus(m.gold, 0.094, 0.004, 0, 0.04, 0, PI / 2);
    const pts = [[0.001, 0], [0.062, 0], [0.07, 0.012], [0.102, 0.07], [0.12, 0.145], [0.11, 0.225], [0.076, 0.29], [0.05, 0.335], [0.046, 0.365], [0.057, 0.39], [0.05, 0.396]];
    k.put(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 30), C, 0, 0.04, 0);
  },
  musicbox(k, m, d) {   // 宝石箱オルゴール — open jewel box with a dancer
    const B = m.tint(d.color || '#7a3a5a', 0.18, 0.25);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.sphere(m.gold, 0.012, x * 0.11, 0.01, z * 0.07, 6);
    k.box(B, 0.24, 0.1, 0.16, 0, 0.068, 0);
    k.box(m.gold, 0.246, 0.01, 0.166, 0, 0.022, 0); k.box(m.gold, 0.246, 0.01, 0.166, 0, 0.113, 0);
    k.box(m.velvet, 0.22, 0.006, 0.14, 0, 0.116, 0);
    k.box(B, 0.24, 0.02, 0.16, 0, 0.19, -0.115, 0, -1.9);
    k.box(m.alu, 0.2, 0.004, 0.13, 0, 0.192, -0.1, 0, -1.9);
    for (let i = 0; i < 3; i++) k.sphere(i === 1 ? m.gemR : m.gemB, 0.011, -0.06 + i * 0.06, 0.27, -0.142, 8);
    k.cyl(m.gold, 0.02, 0.006, 0, 0.122, 0.02, { seg: 12 });
    k.cyl(m.gold, 0.016, 0.05, 0, 0.15, 0.02, { rt: 0.004, seg: 10 }); k.sphere(m.gold, 0.01, 0, 0.183, 0.02, 8);
    k.cyl(m.gold, 0.004, 0.03, 0.135, 0.07, 0, { axis: 'x', seg: 6 }); k.box(m.gold, 0.006, 0.03, 0.008, 0.152, 0.07, 0);
  },
  card(k, m, d) {   // keycard in a reader-style holder (tinted with the card colour)
    const T = m.tint(d.color || '#c03030', 0.32, 0.25);
    k.box(m.black, 0.17, 0.055, 0.11, 0, 0.0275, 0);
    k.box(m.steelD, 0.176, 0.008, 0.116, 0, 0.059, 0);
    k.box(m.black, 0.15, 0.012, 0.012, 0, 0.068, -0.012);
    k.box(m.ledG, 0.016, 0.008, 0.004, 0.06, 0.035, 0.0565); k.box(m.ledA, 0.016, 0.008, 0.004, 0.035, 0.035, 0.0565);
    pushRX(k, 0, 0.066, -0.012, -0.2);
    k.box(T, 0.15, 0.095, 0.005, 0, 0.045, 0);
    k.box(m.ivory, 0.15, 0.015, 0.0056, 0, 0.074, 0);
    k.box(m.gold, 0.024, 0.018, 0.0062, -0.042, 0.038, 0);
    for (let i = 0; i < 3; i++) k.box(m.black, 0.06 - i * 0.012, 0.005, 0.006, 0.025, 0.046 - i * 0.012, 0);
    k.pop();
  },
};
LOOK.sword.wide = true;
const BY_ID = {
  l_empcrown(k, m, d) {   // 黄金の帝冠 — velvet pillow, gold band, eight points, jewels
    k.box(m.velvet, 0.26, 0.05, 0.26, 0, 0.025, 0);
    k.cyl(m.gold, 0.11, 0.06, 0, 0.085, 0, { seg: 24 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2, x = Math.cos(a) * 0.108, z = Math.sin(a) * 0.108; k.cyl(m.gold, 0.016, 0.09, x, 0.16, z, { rt: 0.003, seg: 8 }); k.sphere(m.ivory, 0.01, x, 0.212, z, 8); k.sphere(i % 2 ? m.gemB : m.gemR, 0.014, x, 0.088, z, 8); }
    for (const ry of [0, PI / 2]) k.put(new THREE.TorusGeometry(0.105, 0.008, 6, 24, PI), m.gold, 0, 0.115, 0, 0, ry, 0);
    k.sphere(m.gemR, 0.026, 0, 0.235, 0, 12);
  },
  l_qbit(k, m, d) {   // 量子演算装置 — stacked gold plates with rods and a glowing core
    k.box(m.black, 0.3, 0.04, 0.2, 0, 0.02, 0);
    for (const [r, y] of [[0.12, 0.36], [0.095, 0.27], [0.07, 0.18]]) k.cyl(m.gold, r, 0.012, 0, y, 0, { seg: 24 });
    for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2 + PI / 4; k.cyl(m.gold, 0.005, 0.32, Math.cos(a) * 0.06, 0.2, Math.sin(a) * 0.06, { seg: 6 }); }
    k.box(m.steelD, 0.07, 0.06, 0.07, 0, 0.1, 0); k.sphere(m.gem(d.color), 0.028, 0, 0.1, 0.035, 10);
  },
  l_dragon(k, m, d) {   // 黄金龍像 — coiled body rising to a head, holding a pearl
    k.box(m.lacq, 0.24, 0.035, 0.18, 0, 0.018, 0);
    for (let i = 0; i < 44; i++) { const t = i / 43, a = t * PI * 4; k.sphere(m.gold, 0.026 - t * 0.008, Math.cos(a) * (0.085 - t * 0.04), 0.06 + t * 0.26, Math.sin(a) * (0.085 - t * 0.04), 8); }
    k.box(m.gold, 0.05, 0.045, 0.085, 0.045, 0.345, 0.015);
    for (const s of [-1, 1]) { k.cyl(m.gold, 0.006, 0.06, 0.045 + s * 0.018, 0.39, -0.015, { rt: 0.001, seg: 6 }); k.sphere(m.gemR, 0.007, 0.045 + s * 0.02, 0.36, 0.05, 6); }
    k.sphere(m.ivory, 0.032, 0, 0.07, 0.11, 12);
  },
  l_supercore(k, m, d) {   // エネルギーコア — glass-like core between two caps with rings
    const C = m.gem(d.color);
    for (const y of [0.03, 0.31]) { k.cyl(m.steelD, 0.09, 0.05, 0, y, 0, { seg: 18 }); k.torus(m.gold, 0.092, 0.006, 0, y, 0, PI / 2); }
    for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2; k.cyl(m.alu, 0.008, 0.24, Math.cos(a) * 0.075, 0.17, Math.sin(a) * 0.075, { seg: 8 }); }
    k.sphere(C, 0.045, 0, 0.17, 0, 14);
    for (const y of [0.11, 0.17, 0.23]) k.torus(C, y === 0.17 ? 0.068 : 0.045, 0.005, 0, y, 0, PI / 2);
  },
  l_regalbox(k, m, d) {   // 王家の宝石箱 — open chest full of gems
    const B = m.tint(d.color, 0.2, 0.3);
    k.box(B, 0.24, 0.11, 0.16, 0, 0.065, 0);
    for (const y of [0.018, 0.115]) k.box(m.gold, 0.248, 0.012, 0.168, 0, y, 0);
    k.box(B, 0.24, 0.025, 0.16, 0, 0.2, -0.11, 0, -1.8);
    for (let i = 0; i < 18; i++) k.sphere([m.gemR, m.gemB, m.gold, m.ivory][i % 4], 0.02, -0.08 + (i % 6) * 0.032, 0.128 + (i % 3) * 0.006, -0.04 + Math.floor(i / 6) * 0.04, 6);
  },
  l_goldmask(k, m, d) {   // 黄金仮面 — mask on a stand with lapis eyes and headband
    k.box(m.lacq, 0.16, 0.035, 0.11, 0, 0.018, 0); k.cyl(m.gold, 0.008, 0.1, 0, 0.08, -0.03, { seg: 8 });
    k.put(SPH(1, 20, 16).scale(0.095, 0.14, 0.05), m.gold, 0, 0.24, 0);
    for (const s of [-1, 1]) { k.put(SPH(1, 10, 8).scale(0.024, 0.012, 0.01), m.gemB, s * 0.035, 0.265, 0.047); k.box(m.gold, 0.035, 0.16, 0.02, s * 0.1, 0.21, -0.01, 0, 0, s * 0.12); }
    k.box(m.gold, 0.02, 0.06, 0.02, 0, 0.225, 0.052);
    for (const y of [0.325, 0.35]) k.box(m.gemB, 0.12, 0.009, 0.02, 0, y, 0.03);
  },
  l_atomclock(k, m, d) {   // 原子時計 — metal case with a dial and lamps
    k.box(m.alu, 0.32, 0.18, 0.14, 0, 0.11, 0); k.box(m.black, 0.33, 0.02, 0.15, 0, 0.01, 0);
    k.cyl(m.gold, 0.062, 0.012, -0.07, 0.115, 0.074, { axis: 'z', seg: 24 }); k.cyl(m.ivory, 0.052, 0.014, -0.07, 0.115, 0.076, { axis: 'z', seg: 24 });
    k.box(m.black, 0.005, 0.04, 0.004, -0.07, 0.133, 0.085); k.box(m.black, 0.03, 0.005, 0.004, -0.056, 0.115, 0.085);
    k.box(m.black, 0.12, 0.05, 0.006, 0.075, 0.14, 0.072); k.box(m.ledG, 0.09, 0.015, 0.004, 0.075, 0.14, 0.076);
    for (let i = 0; i < 3; i++) k.sphere(i === 2 ? m.gemR : m.gold, 0.011, 0.04 + i * 0.035, 0.07, 0.072, 8);
  },
  l_bluesap(k, m, d) {   // 青色サファイア — tall cut stone on a claw stand
    k.box(m.velvet, 0.11, 0.035, 0.11, 0, 0.018, 0); k.cyl(m.gold, 0.035, 0.03, 0, 0.05, 0, { rt: 0.022, seg: 10 });
    const B = m.gem(d.color);
    k.put(new THREE.ConeGeometry(0.052, 0.08, 6), B, 0, 0.105, 0, PI, 0, 0);
    k.put(new THREE.CylinderGeometry(0.032, 0.052, 0.06, 6), B, 0, 0.175, 0);
  },
  l_eternity(k, m, d) {   // 懐中時計「永劫」 — open pocket watch on a small easel
    k.box(m.lacq, 0.14, 0.03, 0.1, 0, 0.015, 0);
    k.cyl(m.gold, 0.082, 0.024, 0, 0.125, 0, { axis: 'z', seg: 28 }); k.cyl(m.ivory, 0.066, 0.028, 0, 0.125, 0, { axis: 'z', seg: 28 });
    k.box(m.black, 0.005, 0.048, 0.004, 0, 0.147, 0.017); k.box(m.black, 0.036, 0.005, 0.004, 0.017, 0.125, 0.017);
    k.torus(m.gold, 0.018, 0.004, 0, 0.225, 0); k.cyl(m.gold, 0.082, 0.008, -0.1, 0.125, -0.03, { axis: 'z', seg: 28 });
  },
  l_crimsonruby(k, m, d) {   // 深紅のルビー — brilliant cut on a gold ring stand
    k.box(m.velvet, 0.11, 0.035, 0.11, 0, 0.018, 0); k.torus(m.gold, 0.032, 0.007, 0, 0.052, 0, PI / 2);
    const R = m.gem(d.color);
    k.put(new THREE.ConeGeometry(0.06, 0.07, 8), R, 0, 0.09, 0, PI, 0, 0);
    k.put(new THREE.CylinderGeometry(0.035, 0.06, 0.03, 8), R, 0, 0.14, 0);
  },
  l_diamond(k, m, d) {   // faceted gem floating on a prong over a cushion
    k.box(m.velvet, 0.15, 0.04, 0.15, 0, 0.02, 0); k.box(m.gold, 0.154, 0.006, 0.154, 0, 0.041, 0);
    k.cyl(m.gold, 0.006, 0.06, 0, 0.07, 0, { seg: 6 });
    const R = m.gem(d.color || '#e8323c');
    k.put(new THREE.ConeGeometry(0.058, 0.065, 10), R, 0, 0.1325, 0, PI, 0, 0);
    k.put(new THREE.CylinderGeometry(0.034, 0.058, 0.03, 10), R, 0, 0.18, 0);
  },
  l_statue(k, m) {   // golden Buddha with halo on a lotus base
    const G = m.gold;
    k.cyl(G, 0.16, 0.06, 0, 0.03, 0, { rt: 0.13, seg: 18 });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; k.put(SPH(1, 8, 6).scale(0.032, 0.022, 0.05), G, Math.cos(a) * 0.14, 0.07, Math.sin(a) * 0.14, 0, -a, 0); }
    k.put(SPH(1, 14, 10).scale(0.16, 0.055, 0.11), G, 0, 0.11, 0.01);
    k.put(SPH(1, 14, 12).scale(0.12, 0.14, 0.09), G, 0, 0.22, 0);
    k.put(SPH(0.058, 14, 12), G, 0, 0.39, 0); k.sphere(G, 0.026, 0, 0.45, 0, 10);
    for (const s of [-1, 1]) k.box(G, 0.014, 0.05, 0.02, s * 0.058, 0.38, 0);
    k.torus(G, 0.13, 0.009, 0, 0.36, -0.085); k.torus(G, 0.1, 0.005, 0, 0.36, -0.087);
    k.box(G, 0.012, 0.2, 0.012, 0, 0.24, -0.085);
  },
  l_paint(k, m, d, id) {   // framed oil painting on an easel
    const W = m.wood;
    for (const s of [-1, 1]) k.box(W, 0.026, 0.76, 0.026, s * 0.17, 0.37, 0.02, 0, -0.1, s * -0.08);
    k.box(W, 0.026, 0.72, 0.026, 0, 0.34, -0.15, 0, 0.34, 0);
    k.box(W, 0.44, 0.03, 0.07, 0, 0.2, 0.05, 0, -0.1);
    pushRX(k, 0, 0.445, 0.04, -0.1);
    k.box(m.lacq, 0.46, 0.46, 0.022, 0, 0, -0.014);
    k.plane(m.icon(id), 0.46, 0.46, 0, 0, 0.0015);
    k.pop();
  },
  l_scroll(k, m, d, id) {   // hanging scroll on a lacquer stand
    k.box(m.lacq, 0.42, 0.03, 0.17, 0, 0.015, 0);
    for (const s of [-1, 1]) k.box(m.lacq, 0.026, 0.74, 0.026, s * 0.19, 0.385, -0.03);
    k.box(m.lacq, 0.42, 0.026, 0.026, 0, 0.755, -0.03); k.box(m.gold, 0.43, 0.006, 0.028, 0, 0.771, -0.03);
    k.box(m.gold, 0.003, 0.05, 0.003, 0, 0.72, -0.02);
    k.box(m.ivory, 0.33, 0.49, 0.006, 0, 0.465, -0.017);   // silk backing
    k.plane(m.icon(id, true), 0.31, 0.465, 0, 0.465, -0.0125);
    k.plane(m.icon(id, true), 0.31, 0.465, 0, 0.465, -0.0215, PI);   // back side too (it turns on the Lv3 turntable)
  },
  l_egg(k, m, d) {   // jewelled egg on a gold tripod
    const E = m.tint(d.color || '#c83a4a', 0.16, 0.35);
    k.cyl(m.gold, 0.072, 0.02, 0, 0.01, 0, { seg: 18 });
    for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2; k.cyl(m.gold, 0.005, 0.075, Math.cos(a) * 0.04, 0.055, Math.sin(a) * 0.04, { seg: 5, rx: Math.sin(a) * 0.25, rz: -Math.cos(a) * 0.25 }); }
    k.torus(m.gold, 0.046, 0.007, 0, 0.09, 0, PI / 2);
    k.put(SPH(1, 24, 18).scale(0.08, 0.112, 0.08), E, 0, 0.19, 0);
    k.put(new THREE.TorusGeometry(1, 0.07, 6, 30).scale(0.081, 0.081, 0.081), m.gold, 0, 0.19, 0, PI / 2, 0, 0);
    for (const ry of [0, PI / 2]) k.put(new THREE.TorusGeometry(1, 0.055, 6, 30).scale(0.081, 0.113, 0.081), m.gold, 0, 0.19, 0, 0, ry, 0);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + PI / 4; k.sphere(i % 2 ? m.gemB : m.ivory, 0.009, Math.cos(a) * 0.082, 0.19, Math.sin(a) * 0.082, 6); }
    k.sphere(m.ivory, 0.014, 0, 0.305, 0, 8);
  },
};
const SCALE = { card: 1.7, medal: 1.35, l_diamond: 1.45 };
function fallbackModel(k, m, d, id) {   // unknown future items: tinted plinth block + icon card
  const T = m.tint(d?.color || '#8a8a80', 0.5, 0.2);
  k.box(T, 0.22, 0.045, 0.13, 0, 0.0225, 0);
  pushRX(k, 0, 0.045, -0.02, -0.12);
  k.box(m.lacq, 0.28, 0.32, 0.014, 0, 0.16, -0.008);
  k.plane(m.icon(id), 0.26, 0.3, 0, 0.16, 0.0005);
  k.pop();
}
function modelFor(id, d) {
  if (BY_ID[id]) return { f: BY_ID[id], key: id };
  if (d?.look && LOOK[d.look]) return { f: LOOK[d.look], key: d.look };
  if (d?.type === 'key') return { f: LOOK.card, key: 'card' };
  return { f: fallbackModel, key: 'fallback' };
}

// ---------------------------------------------------------------- icons → canvas
function svgToSrc(html, color, px = 256) {
  let s = html.trim();
  try {
    const doc = new DOMParser().parseFromString(s, 'image/svg+xml');
    const el = doc.documentElement;
    if (el && el.nodeName.toLowerCase() === 'svg' && !doc.querySelector('parsererror')) {
      const vb = (el.getAttribute('viewBox') || '0 0 100 100').trim().split(/[\s,]+/).map(Number);
      const sc = px / Math.max(vb[2] || 100, vb[3] || 100);
      el.setAttribute('width', Math.round((vb[2] || 100) * sc)); el.setAttribute('height', Math.round((vb[3] || 100) * sc));
      if (!el.getAttribute('fill')) el.setAttribute('fill', color);
      el.setAttribute('color', color);
      if (!el.getAttribute('xmlns')) el.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      s = new XMLSerializer().serializeToString(el);
    }
  } catch (e) { /* fall through with the raw string */ }
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
}
async function loadIcon(id) {
  let html = '';
  try { html = itemIcon(id) || ''; } catch (e) { return null; }
  const wait = /data-gzt="([^"]+)"/.exec(html); if (wait) { const p = await whenPicture(wait[1]); html = p && !p.startsWith('<') ? `<img src="${p}">` : p || html; }      // the picture of the model, not the empty cell that holds its place
  const img = /^\s*<img[^>]*\ssrc="([^"]+)"/.exec(html);
  const src = img ? img[1] : /^\s*<svg/.test(html) ? svgToSrc(html, '#dcdacb') : null;
  if (!src) return Promise.resolve(null);
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im); im.onerror = () => res(null);
    im.src = src;
  });
}

// ---------------------------------------------------------------- the hall
export class CollectionHall {
  constructor(room) {
    this.room = room;
    this.lo = room.lo; this.hi = room.hi;
    this.lib = room.lib;
    this.mats = []; this.texs = [];            // persistent for the room's life
    this.protos = new Map(); this.tints = new Map(); this.iconMats = new Map();
    this.dyn = { mats: [], texs: [] };         // per build
    this.g = new THREE.Group(); this.g.name = 'collection-hall'; room.scene.add(this.g);
    this.fxG = new THREE.Group(); room.scene.add(this.fxG);
    this.anims = []; this.fx = []; this.picks = []; this.stops = []; this.slots = new Map(); this.knives = new Map();
    this.sig = ''; this.L = MIN_L; this.builds = 0; this.buildMs = 0;
    this.k = 1;
    this.initMats();
    this.lights = [];
    for (let i = 0; i < (this.lo ? 1 : 2); i++) { const l = new THREE.PointLight(0xffe0b4, 0, 9, 1.3); room.scene.add(l); this.lights.push(l); }
    // hover highlight: corner brackets of a unit box, moved / scaled onto the hovered pick
    const v = [], L = 0.16;
    for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) {
      v.push(x, y, z, x - Math.sign(x) * L, y, z, x, y, z, x, y - Math.sign(y) * L * 0.6, z, x, y, z, x, y, z - Math.sign(z) * L);
    }
    const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    this.hlMat = new THREE.LineBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false, fog: false }); this.mats.push(this.hlMat);
    this.hl = new THREE.LineSegments(eg, this.hlMat); this.hl.renderOrder = 20; this.hl.visible = false; this.hl.matrixAutoUpdate = false; room.scene.add(this.hl);
  }

  get profile() { return this.room.profile; }

  initMats() {
    const { cvs } = this.lib, M = this.room.M, T = this.room.T;
    const std = (o, uvs) => { const m = new THREE.MeshStandardMaterial(o); if (uvs) m.userData.uvs = uvs; this.mats.push(m); return m; };
    const basic = (o) => { const m = new THREE.MeshBasicMaterial(o); this.mats.push(m); return m; };
    const tex = (t) => { this.texs.push(t); return t; };
    const glow = tex(cvs(64, 64, (c, w, h) => {
      const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    }));
    const spark = tex(cvs(64, 64, (c, w, h) => {
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 10); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,255,255,.9)';
      for (const [w2, h2] of [[30, 2], [2, 30]]) { const gg = c.createLinearGradient(32 - w2, 32 - h2, 32 + w2, 32 + h2); gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(0.5, 'rgba(255,255,255,1)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gg; c.fillRect(32 - w2, 32 - h2, w2 * 2, h2 * 2); }
    }));
    const hc = hallColor(this.profile);   // 展示室の内装（src/prestige.js）: 通路の敷物・腰壁・台座の布
    const carpet = tex(cvs(128, 128, (c, w, h) => {
      c.fillStyle = hc || '#3a0d10'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.18})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      c.fillStyle = '#b08a40'; c.fillRect(0, 8, w, 3); c.fillRect(0, h - 11, w, 3);
      c.fillStyle = hc ? 'rgba(0,0,0,.45)' : '#25080a'; c.fillRect(0, 0, w, 7); c.fillRect(0, h - 7, w, 7);
      c.strokeStyle = 'rgba(176,138,64,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(w / 2, 28); c.lineTo(w / 2 + 26, h / 2); c.lineTo(w / 2, h - 28); c.lineTo(w / 2 - 26, h / 2); c.closePath(); c.stroke();
    }, true));
    this.glowTex = glow; this.sparkTex = spark;
    this.C = {
      wall: std({ color: 0x2b2f2c, map: T.conc, roughness: 0.92 }, 2.2),
      wain: std({ color: 0x3a281a, roughness: 0.55, metalness: 0.05 }),
      floor: std({ color: 0x43413c, map: T.floor, roughness: 0.38, metalness: 0.08 }, 2),
      carpet: std({ color: 0xffffff, map: carpet, roughness: 1 }, 1.5),
      lacq: std({ color: 0x0e0e10, roughness: 0.16, metalness: 0.25 }),
      plinth0: std({ color: 0x353736, map: T.conc, roughness: 0.96 }, 1.2),
      plinth1: std({ color: 0x5b636b, roughness: 0.62, metalness: 0.18 }),
      wood: std({ color: 0x5c3a1e, roughness: 0.42 }),
      velvet: std({ color: 0x5c0e16, roughness: 1 }),
      glass: std({ color: 0xd6ecf2, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.085, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 2.4 }),
      sil: std({ color: 0x060708, roughness: 1, metalness: 0 }),
      cone: basic({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
      pool: basic({ map: glow, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2 }),
      hit: basic({ visible: false }),
    };
    if (hc) { this.C.velvet.color.set(hc); this.C.wain.color.set(hc).multiplyScalar(0.8); }
    // model material set (passed to the model builders)
    const gem = (hex) => this.tintMat(`gem:${hex}`, () => std({ color: new THREE.Color(hex), roughness: 0.06, metalness: 0.35, emissive: new THREE.Color(hex).multiplyScalar(0.18), flatShading: true }));
    this.MM = {
      gold: M.gold, brass: M.brass, black: M.black, steel: M.steel, steelD: M.steelD, alu: M.alu, red: M.red, ledG: M.ledG, ledA: M.ledA,
      wood: this.C.wood, lacq: this.C.lacq, velvet: this.C.velvet,
      ivory: std({ color: 0xe6dcc4, roughness: 0.55 }),
      gemR: gem('#d0182c'), gemB: gem('#2a5ad8'), gem,
      tint: (hex, rough = 0.5, metal = 0.2, dbl = false) => this.tintMat(`t:${hex}:${rough}:${metal}:${dbl}`, () => std({ color: new THREE.Color(hex), roughness: rough, metalness: metal, side: dbl ? THREE.DoubleSide : THREE.FrontSide })),
      icon: (id, fill) => this.iconMat(id, fill),
    };
  }
  tintMat(key, make) { let m = this.tints.get(key); if (!m) { m = make(); this.tints.set(key, m); } return m; }

  /** Cut-out material showing an item's icon (paintings, scrolls, unknown items). Drawn when the image loads. */
  iconMat(id, fill = false) {   // fill: stretch the icon over the whole texture (the plane's aspect matches the icon)
    const key = fill ? `${id}|fill` : id;
    let m = this.iconMats.get(key);
    if (m) return m;
    const S = this.lo ? 128 : 256;
    const t = this.lib.cvs(S, S, (c) => c.clearRect(0, 0, S, S));
    m = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.3, roughness: 0.75, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12 });
    this.mats.push(m); this.texs.push(t); this.iconMats.set(key, m);
    loadIcon(id).then((img) => {
      if (!img || this.dead) return;
      const c = t.image.getContext('2d'), k = Math.min(S / img.width, S / img.height);
      c.clearRect(0, 0, S, S);
      if (fill) c.drawImage(img, 0, 0, S, S);
      else c.drawImage(img, (S - img.width * k) / 2, (S - img.height * k) / 2, img.width * k, img.height * k);
      t.needsUpdate = true;
    });
    return m;
  }

  // ------------------------------------------------------------ prototypes (cached geometry per item)
  /** Merged parts of a Kit as [{ geo, mat }] (geometries owned by the caller). */
  kitParts(k) {
    const out = [];
    for (const { mat, list } of k.b.values()) {
      for (const x of list) if (x.groups.length) x.clearGroups();
      const g = list.length === 1 ? list[0] : mergeGeometries(list, false);
      if (list.length > 1) for (const x of list) x.dispose();
      if (g) out.push({ geo: g, mat });
    }
    k.b.clear();
    return out;
  }
  normalize(parts, { center = false } = {}) {
    const bb = new THREE.Box3();
    for (const p of parts) { p.geo.computeBoundingBox(); bb.union(p.geo.boundingBox); }
    const c = bb.getCenter(new THREE.Vector3());
    const dy = center ? -c.y : -bb.min.y;
    for (const p of parts) p.geo.translate(-c.x, dy, -c.z);
    const size = bb.getSize(new THREE.Vector3());
    return { parts, size };
  }
  /** Display model of a shelf item (procedural, item space: base on y = 0, centred, front +z). */
  proto(id) {
    const key = `i:${id}`;
    let p = this.protos.get(key);
    if (p) return p;
    const d = ITEMS[id], { f, key: mk } = modelFor(id, d);
    const k = new this.lib.Kit();
    try { f(k, this.MM, d || {}, id); } catch (e) { console.warn('[collection3d] model', id, e); k.b.clear(); fallbackModel(k, this.MM, d, id); }
    const s = SCALE[mk] || SCALE[id] || 1;
    const parts = this.kitParts(k);
    if (s !== 1) for (const q of parts) q.geo.scale(s, s, s);
    p = this.normalize(parts);
    p.wide = !!f.wide || p.size.x > 0.62;
    this.protos.set(key, p);
    return p;
  }
  /** Melee weapon model: blade toward +x, centred; length 1 (scaled at placement). */
  knifeProto(id, skin) {
    const key = `k:${id}:${skin || ''}:${weaponModelsGen()}`;
    let p = this.protos.get(key);
    if (p) return p;
    let m;
    try { m = buildWeaponModel({ id, skin: skin || undefined }); } catch (e) { console.warn('[collection3d] knife', id, e); return null; }
    const g = m.group;
    g.rotation.set(0, 0, 0); g.position.set(0, 0, 0); g.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(g), size = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
    const len = Math.max(size.x, size.y, size.z, 0.05);
    const T = new THREE.Matrix4().makeRotationY(-PI / 2).multiply(new THREE.Matrix4().makeScale(1 / len, 1 / len, 1 / len)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
    const k = new this.lib.Kit();
    g.traverse((o) => {
      if (!o.isMesh || !o.geometry?.attributes?.position) return;
      const geo = o.geometry.clone();
      if (!geo.attributes.normal) geo.computeVertexNormals();
      for (const n of ['position', 'normal', 'uv']) { const q = geo.attributes[n]; if (!q || (q.array instanceof Float32Array && !q.isInterleavedBufferAttribute)) continue; const F = new Float32Array(q.count * (n === 'uv' ? 2 : 3)), s = n === 'uv' ? 2 : 3; for (let i = 0; i < q.count; i++) for (let k = 0; k < s; k++) F[i * s + k] = q.getComponent(i, k); geo.setAttribute(n, new THREE.BufferAttribute(F, s)); }   // baked models pack theirs small: silhouettes of all blades go into one batch
      geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(T, o.matrixWorld));
      for (const n of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(n)) geo.deleteAttribute(n);
      if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
      k.raw(geo, Array.isArray(o.material) ? o.material[0] : o.material);
    });
    g.traverse((o) => o.geometry?.dispose());
    p = this.normalize(this.kitParts(k), { center: true });
    this.protos.set(key, p);
    return p;
  }
  /** Place a prototype into a Kit (scaled; optional material override for silhouettes). */
  place(K, p, x, y, z, { ry = 0, s = 1, mat = null } = {}) {
    for (const q of p.parts) {
      const g = q.geo.clone();
      if (s !== 1) g.scale(s, s, s);
      K.put(g, mat || q.mat, x, y, z, 0, ry, 0);
    }
  }

  // ------------------------------------------------------------ build
  signature() {
    const P = this.profile; if (!P) return '';
    return [JSON.stringify(P.coll?.shelf || {}), (P.melee?.owned || []).join(','), JSON.stringify(P.melee?.skins || {}), weaponModelsGen(), Object.keys(ITEMS).length].join('|');
  }

  clear() {
    for (const c of [...this.g.children]) { this.g.remove(c); c.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    for (const m of this.dyn.mats) m.dispose();
    for (const t of this.dyn.texs) t.dispose();
    this.dyn = { mats: [], texs: [] };
    this.anims = []; this.picks = []; this.slots = new Map(); this.knives = new Map(); this.sparks = null;
    this.hl.visible = false;
  }

  build() {
    const P = this.profile; if (!P) return;
    const t0 = performance.now();
    this.clear();
    this.sig = this.signature();
    this.builds++;
    const list = shelfList(P);
    const melee = Object.keys(ITEMS).filter((id) => ITEMS[id]?.type === 'melee' && !ITEMS[id].retired)
      .sort((a, b) => !!ITEMS[a].bossOnly - !!ITEMS[b].bossOnly || (+ITEMS[a].price || 0) - (+ITEMS[b].price || 0));
    const owned = new Set((P.melee?.owned || []).filter((id) => ITEMS[id]?.type === 'melee'));
    this.list = list; this.melee = melee; this.owned = owned;
    const lay = this.layout(list);
    this.L = lay.L;
    this.plateAtlas(lay, melee, owned);
    const K = new this.lib.Kit();
    this.sparkPts = [];
    this.shell(K, lay);
    for (const S of lay.slots) this.slot(K, S);
    this.knifeWall(K, melee, owned, lay);
    K.bake(this.g, { shadow: false });
    this.makeSparks();
    this.placeLights();
    this.buildMs = Math.round(performance.now() - t0);
  }

  /** Split the slot sequence over the north wall (west→east) and south wall (east→west), find the hall length and camera stops. */
  layout(list) {
    const seq = list.map((s, i) => ({ s, id: s.id, w: slotW(s.d), gap: i && list[i - 1].group !== s.group ? GAP : 0 }));
    const len = (a) => a.reduce((t, x, i) => t + x.w + (i ? x.gap : 0), 0);
    let best = { k: seq.length, cost: Infinity };
    for (let k = 0; k <= seq.length; k++) {
      const a = len(seq.slice(0, k)), b = len(seq.slice(k));
      const cost = Math.max(a, b) + (k > 0 && k < seq.length && !seq[k].gap ? 0.45 : 0) + (a < b ? 0.01 : 0);
      if (cost < best.cost) best = { k, cost };
    }
    const north = seq.slice(0, best.k), south = seq.slice(best.k);
    const run = Math.max(len(north), len(south));
    const L = Math.max(MIN_L, ENTRY + run + END);
    const x0 = HALL.x0, xE = x0 + L;
    const slots = [];
    const lay = (arr, wall) => {
      let u = 0;
      arr.forEach((x, i) => {
        if (i) u += x.gap;
        const c = u + x.w / 2; u += x.w;
        const wx = wall === 'n' ? x0 + ENTRY + c : xE - END - c;
        slots.push({ ...x, wall, u: c, x: wx, z: wall === 'n' ? ZN : ZS, ry: wall === 'n' ? 0 : PI, lv: x.s.lv });
      });
    };
    lay(north, 'n'); lay(south, 's');
    // camera stops: entry → north windows → knife wall → south windows
    const stops = [{ id: 'entry', jp: '入口', en: 'ENTRANCE', p: [x0 + 0.85, 1.8, HALL.zc], t: [x0 + L * 0.8, 1.2, HALL.zc], fov: 64 }];
    const windows = (wall) => {
      const ss = slots.filter((s) => s.wall === wall);
      const out = [];
      let cur = null;
      for (const s of ss) {
        const a = s.x - s.w / 2, b = s.x + s.w / 2;
        if (cur && Math.max(cur.b, b) - Math.min(cur.a, a) <= WIN) { cur.a = Math.min(cur.a, a); cur.b = Math.max(cur.b, b); cur.s.push(s); } else { cur = { a, b, s: [s] }; out.push(cur); }
      }
      return out.map((w) => {
        const cx = (w.a + w.b) / 2, groups = [...new Set(w.s.map((s) => s.s.group))];
        const jp = groups.map((g) => SHELF_GROUPS.find((x) => x.key === g)?.jp || g).join('・');
        const dz = wall === 'n' ? 1 : -1;
        return { id: `${wall}${out.indexOf(w)}`, jp: `${jp}の展示`, en: `${wall === 'n' ? 'NORTH' : 'SOUTH'} WALL`, p: [cx, 1.66, HALL.zc + dz * 0.95], t: [cx, 1.32, wall === 'n' ? ZN : ZS], fov: 56, wall };
      });
    };
    const ws = (wall) => { const w = windows(wall); return wall === 'n' ? w : w; };
    stops.push(...ws('n'));
    stops.push({ id: 'knives', jp: 'ナイフ壁', en: 'KNIFE WALL', p: [xE - 3.9, 1.72, HALL.zc], t: [xE, 1.66, HALL.zc], fov: 56 });
    stops.push(...ws('s'));
    this.stops = stops;
    return { L, x0, xE, slots, north, south };
  }

  /** One atlas texture for every plate / sign in the hall (one material, one draw). */
  plateAtlas(lay, melee, owned) {
    const lo = this.lo, F = this.lib.FONT;
    const S = lo ? 0.6 : 1;
    const reqs = [];
    for (const s of lay.slots) {
      reqs.push({ key: `slot:${s.id}`, w: 320, h: 112, draw: (c, w, h) => this.drawSlotPlate(c, w, h, s.s) });
      if (s.lv) reqs.push({ key: `info:${s.id}`, w: 400, h: 256, draw: (c, w, h) => this.drawInfo(c, w, h, s.s) });
    }
    const groups = this.groupRuns(lay);
    for (const g of groups) reqs.push({ key: `grp:${g.key}:${g.wall}`, w: 560, h: 104, draw: (c, w, h) => this.drawGroupSign(c, w, h, g) });
    for (const id of melee) reqs.push({ key: `knife:${id}`, w: 240, h: 60, draw: (c, w, h) => this.drawKnifeTag(c, w, h, id, owned.has(id)) });
    reqs.push({ key: 'hall', w: 1100, h: 180, draw: (c, w, h) => this.drawHallSign(c, w, h) });
    let W = lo ? 1024 : 2048, k = S, rects;
    for (let tries = 0; tries < 8; tries++) {
      rects = this.pack(reqs, W, k);
      if (rects.h <= 2048) break;
      k *= 0.82;
    }
    const H = Math.max(64, Math.ceil(rects.h / 32) * 32);
    const tex = this.lib.cvs(W, H, (c) => {
      c.clearRect(0, 0, W, H);
      for (const r of reqs) { c.save(); c.translate(r.x, r.y); c.scale(k, k); r.draw(c, r.w, r.h, F); c.restore(); }
    });
    tex.anisotropy = 8;
    this.dyn.texs.push(tex);
    this.plateMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.1, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.42 });
    this.dyn.mats.push(this.plateMat);
    this.atlas = { W, H, map: Object.fromEntries(reqs.map((r) => [r.key, r])) };
    this.groups = groups;
  }
  pack(reqs, W, k) {
    const order = [...reqs].sort((a, b) => b.h - a.h);
    let x = 0, y = 0, row = 0;
    for (const r of order) {
      const w = Math.ceil(r.w * k), h = Math.ceil(r.h * k);
      if (x + w > W) { y += row + 2; x = 0; row = 0; }
      r.x = x; r.y = y; r.pw = w; r.ph = h;
      x += w + 2; row = Math.max(row, h);
    }
    return { h: y + row };
  }
  /** Plane showing an atlas plate. */
  plate(K, key, w, h, x, y, z, rx = 0, ry = 0) {
    const r = this.atlas?.map[key]; if (!r) return;
    const { W, H } = this.atlas;
    const g = new THREE.PlaneGeometry(w, h);
    const u0 = (r.x + 0.5) / W, u1 = (r.x + r.pw - 0.5) / W, v1 = 1 - (r.y + 0.5) / H, v0 = 1 - (r.y + r.ph - 0.5) / H;
    g.attributes.uv.array.set([u0, v1, u1, v1, u0, v0, u1, v0]);
    K.put(g, this.plateMat, x, y, z, rx, ry, 0);
  }
  /** Contiguous runs of a group on one wall (one sign each). */
  groupRuns(lay) {
    const out = [];
    for (const s of lay.slots) {
      const last = out[out.length - 1];
      if (last && last.key === s.s.group && last.wall === s.wall) { last.slots.push(s); continue; }
      out.push({ key: s.s.group, wall: s.wall, slots: [s] });
    }
    for (const g of out) {
      const all = this.list.filter((x) => x.group === g.key);
      g.jp = SHELF_GROUPS.find((x) => x.key === g.key)?.jp || g.key;
      g.en = GROUP_EN[g.key] || String(g.key).toUpperCase();
      g.shown = all.filter((x) => x.lv > 0).length; g.total = all.length;
      g.lv = all.reduce((t, x) => t + x.lv, 0); g.max = all.length * SHELF_MAX;
    }
    return out;
  }

  // ------------------------------------------------------------ plate drawing
  fit(c, text, maxW, size, weight = 800, font = this.lib.FONT) {
    let s = size;
    do { c.font = `${weight} ${s}px ${font}`; if (c.measureText(text).width <= maxW) break; s -= 1; } while (s > 9);
    return s;
  }
  drawSlotPlate(c, w, h, s) {
    const lv = s.lv, name = s.d?.name || s.id;
    c.textBaseline = 'middle';
    if (lv === 0) {
      c.fillStyle = '#121413'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#2f322d'; c.lineWidth = 4; c.strokeRect(4, 4, w - 8, h - 8);
      c.fillStyle = '#5e6158'; c.font = `900 70px ${this.lib.FONT}`; c.textAlign = 'center'; c.fillText('？', 58, h / 2 + 4);
      c.textAlign = 'left'; c.fillStyle = '#7a7c70'; c.font = `800 30px ${this.lib.FONT}`; c.fillText('未展示', 110, h / 2 - 14);
      c.fillStyle = '#55574e'; c.font = '700 16px monospace'; c.fillText('NOT ON DISPLAY', 112, h / 2 + 22);
      return;
    }
    if (lv === 1) {
      c.fillStyle = '#e4ddc7'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#8f8670'; c.lineWidth = 3; c.strokeRect(6, 6, w - 12, h - 12);
      c.fillStyle = '#1d1a14'; this.fit(c, name, w - 30, 30); c.textAlign = 'left'; c.fillText(name, 15, 38);
      c.fillStyle = '#9a6a10'; c.font = `700 26px ${this.lib.FONT}`; c.fillText(starsTxt(1), 15, 80);
      c.fillStyle = '#6a6250'; c.font = '700 16px monospace'; c.textAlign = 'right'; c.fillText('Lv1', w - 16, 82); c.textAlign = 'left';
      return;
    }
    if (lv === 2) {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#c9a458'); g.addColorStop(0.5, '#a07a32'); g.addColorStop(1, '#7a5a22');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(40,24,6,.6)'; c.lineWidth = 3; c.strokeRect(7, 7, w - 14, h - 14);
      c.strokeStyle = 'rgba(255,236,180,.35)'; c.lineWidth = 1.5; c.strokeRect(11, 11, w - 22, h - 22);
      const eng = (txt, x, y) => { c.fillStyle = 'rgba(255,236,180,.45)'; c.fillText(txt, x + 1, y + 1.5); c.fillStyle = '#2b1a06'; c.fillText(txt, x, y); };
      this.fit(c, name, w - 36, 30); c.textAlign = 'center'; eng(name, w / 2, 40);
      c.font = `700 26px ${this.lib.FONT}`; eng(starsTxt(2), w / 2, 80);
      c.textAlign = 'left';
      return;
    }
    // Lv3 — gold plaque with the date reached
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#f6dc86'); g.addColorStop(0.45, '#c8922e'); g.addColorStop(0.7, '#f2d27a'); g.addColorStop(1, '#a8761e');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#5a3a08'; c.lineWidth = 4; c.strokeRect(5, 5, w - 10, h - 10);
    c.strokeStyle = 'rgba(255,246,210,.7)'; c.lineWidth = 1.5; c.strokeRect(11, 11, w - 22, h - 22);
    for (const [x, y] of [[11, 11], [w - 11, 11], [11, h - 11], [w - 11, h - 11]]) { c.fillStyle = '#5a3a08'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); }
    c.textAlign = 'center';
    c.fillStyle = '#2a1802'; this.fit(c, name, w - 44, 28, 900); c.fillText(name, w / 2, 32);
    c.fillStyle = '#8a1a10'; c.font = `800 24px ${this.lib.FONT}`; c.fillText(starsTxt(3), w / 2, 63);
    c.fillStyle = '#3a2404'; c.font = `700 16px ${this.lib.FONT}`; c.fillText(`豪華展示　${fmtDate(s.lvAt?.[2])} 達成`, w / 2, 92);
    c.textAlign = 'left';
  }
  /** Wall info panel (museum caption): name, group, stars, wrapped description. Style follows the level. */
  drawInfo(c, w, h, s) {
    const lv = s.lv, d = s.d || {}, F = this.lib.FONT;
    const st = [null, { bg: '#e8e1cc', fg: '#1d1a14', sub: '#6a6250', line: '#8f8670', star: '#9a6a10' },
      { bg: '#24170d', fg: '#ecd9a6', sub: '#b0915a', line: '#b08a40', star: '#e0b050' },
      { bg: '#0d0b0a', fg: '#f6e2a8', sub: '#c8a050', line: '#e0b84a', star: '#f0c850' }][lv];
    c.fillStyle = st.bg; c.fillRect(0, 0, w, h);
    c.strokeStyle = st.line; c.lineWidth = lv === 3 ? 5 : 3; c.strokeRect(6, 6, w - 12, h - 12);
    if (lv === 3) { c.lineWidth = 1.5; c.strokeRect(13, 13, w - 26, h - 26); }
    c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    c.fillStyle = st.fg; this.fit(c, d.name || s.id, w - 44, 30, 900); c.fillText(d.name || s.id, 22, 46);
    const grp = SHELF_GROUPS.find((g) => g.key === s.group)?.jp || '';
    c.fillStyle = st.sub; c.font = `700 16px ${F}`; c.fillText(`${grp} · ${RARITY[rarityOf(s.id)]?.name || ''} · ${RARITY[rarityOf(s.id)]?.en || ''}`, 22, 72);
    c.fillStyle = st.star; c.font = `700 20px ${F}`; c.textAlign = 'right'; c.fillText(starsTxt(lv), w - 22, 72); c.textAlign = 'left';
    c.fillStyle = st.line; c.fillRect(22, 84, w - 44, 2);
    c.fillStyle = st.fg; c.font = `500 17px ${F}`;
    const lines = [], txt = String(d.desc || ''), maxW = w - 44;
    let cur = '';
    for (const ch of txt) { if (c.measureText(cur + ch).width > maxW) { lines.push(cur); cur = ch; } else cur += ch; }
    if (cur) lines.push(cur);
    lines.slice(0, 6).forEach((l, i) => c.fillText(i === 5 && lines.length > 6 ? l.slice(0, -1) + '…' : l, 22, 112 + i * 24));
  }
  drawGroupSign(c, w, h, g) {
    c.fillStyle = 'rgba(12,12,12,.92)'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#b08a40'; c.lineWidth = 3; c.strokeRect(5, 5, w - 10, h - 10);
    c.textBaseline = 'middle'; c.textAlign = 'left';
    c.fillStyle = '#efe6cc'; c.font = `900 46px ${this.lib.FONT}`; c.fillText(g.jp, 26, h / 2 + 2);
    const jw = c.measureText(g.jp).width;
    c.fillStyle = '#d9a441'; c.font = '700 20px monospace'; c.fillText(g.en, 26 + jw + 16, h / 2 + 4);
    c.textAlign = 'right'; c.fillStyle = '#cfc8b0'; c.font = `800 24px ${this.lib.FONT}`; c.fillText(`展示 ${g.shown}/${g.total}`, w - 24, h / 2 - 14);
    c.fillStyle = '#d9a441'; c.font = '700 18px monospace'; c.fillText(`★ ${g.lv}/${g.max}`, w - 24, h / 2 + 18);
    c.textAlign = 'left';
  }
  drawKnifeTag(c, w, h, id, own) {
    const d = ITEMS[id];
    if (own) {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#c9a458'); g.addColorStop(1, '#7a5a22');
      c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(40,24,6,.55)'; c.lineWidth = 2; c.strokeRect(4, 4, w - 8, h - 8);
      c.fillStyle = '#2b1a06';
    } else {
      c.fillStyle = '#151615'; c.fillRect(0, 0, w, h); c.strokeStyle = '#33352f'; c.lineWidth = 2; c.strokeRect(4, 4, w - 8, h - 8);
      c.fillStyle = '#6a6c62';
    }
    c.textBaseline = 'middle'; c.textAlign = 'center';
    const t = own ? (d?.short || d?.name || id) : '未所持';
    this.fit(c, t, w - 20, 28); c.fillText(t, w / 2, h / 2 + 1);
    c.textAlign = 'left';
  }
  drawHallSign(c, w, h) {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1a1712'); g.addColorStop(1, '#0d0c0a');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#c8a050'; c.lineWidth = 5; c.strokeRect(8, 8, w - 16, h - 16);
    c.strokeStyle = 'rgba(200,160,80,.4)'; c.lineWidth = 2; c.strokeRect(16, 16, w - 32, h - 32);
    c.textBaseline = 'middle'; c.textAlign = 'center';
    c.fillStyle = '#f4ead0'; c.font = `900 70px ${this.lib.FONT}`; c.fillText('コレクションルーム', w / 2, 66);
    c.fillStyle = '#d9a441'; c.font = '700 24px monospace'; c.fillText('COLLECTION ROOM  //  SHELTER B-07', w / 2, 114);
    const L = this.list || [], shown = L.filter((x) => x.lv > 0).length, lv = L.reduce((t, x) => t + x.lv, 0);
    c.fillStyle = '#bdb5a0'; c.font = `700 24px ${this.lib.FONT}`;
    c.fillText(`展示 ${shown}/${L.length}　合計Lv ${lv}/${L.length * SHELF_MAX}　近接武器 ${this.owned?.size || 0}/${this.melee?.length || 0}`, w / 2, 152);
    c.textAlign = 'left';
  }

  // ------------------------------------------------------------ geometry
  shell(K, lay) {
    const C = this.C, M = this.room.M, h = HALL.h, { L, x0, xE } = lay, zc = HALL.zc, W = ZS - ZN, cx = x0 + L / 2;
    const [d0, d1] = HALL.door, dh = HALL.doorH;
    K.box(C.floor, xE + 0.15 - 10, 0.1, W, (10 + xE + 0.15) / 2, -0.05, zc);
    K.box(C.carpet, L - 0.9, 0.008, 1.5, x0 + 0.25 + (L - 0.9) / 2, 0.004, zc);
    K.box(M.concD, L + 0.6, 0.2, W + 0.6, cx, h + 0.1, zc);
    K.box(C.wall, L + 0.6, h, 0.3, cx, h / 2, ZN - 0.15);
    K.box(C.wall, L + 0.6, h, 0.3, cx, h / 2, ZS + 0.15);
    K.box(C.wall, 0.3, h, W, xE + 0.15, h / 2, zc);
    // hall side of the shared west wall (dark paint around the doorway)
    K.box(C.wall, 0.02, h, d0 - ZN, x0 + 0.01, h / 2, (ZN + d0) / 2);
    K.box(C.wall, 0.02, h, ZS - d1, x0 + 0.01, h / 2, (d1 + ZS) / 2);
    K.box(C.wall, 0.02, h - dh, d1 - d0, x0 + 0.01, (dh + h) / 2, (d0 + d1) / 2);
    // wainscot + brass rails along the three display walls
    for (const [z, s] of [[ZN, 1], [ZS, -1]]) {
      K.box(C.wain, L, 0.95, 0.025, cx, 0.475, z + s * 0.0125);
      K.box(M.brass, L, 0.025, 0.04, cx, 0.96, z + s * 0.02);
      K.box(M.black, L, 0.1, 0.035, cx, 0.05, z + s * 0.03);
      K.box(M.brass, L, 0.018, 0.03, cx, 2.68, z + s * 0.015);
      K.box(M.strip, L - 0.2, 0.03, 0.05, cx, h - 0.06, z + s * 0.08);      // ceiling cove light
      K.box(M.steelD, L - 0.4, 0.03, 0.05, cx, h - 0.02, z + s * 1.31);     // spot track
    }
    K.box(C.wain, 0.025, 0.95, W, xE - 0.0125, 0.475, zc); K.box(M.brass, 0.04, 0.025, W, xE - 0.02, 0.96, zc);
    K.box(M.black, 0.035, 0.1, W, xE - 0.03, 0.05, zc);
    // doorway trim (hall side) + threshold
    K.box(M.brass, 0.05, dh + 0.06, 0.06, x0 + 0.03, (dh + 0.06) / 2, d0 - 0.03); K.box(M.brass, 0.05, dh + 0.06, 0.06, x0 + 0.03, (dh + 0.06) / 2, d1 + 0.03);
    K.box(M.brass, 0.05, 0.06, d1 - d0 + 0.12, x0 + 0.03, dh + 0.03, (d0 + d1) / 2);
    K.box(M.steelD, 0.42, 0.012, d1 - d0, 10.15, 0.006, (d0 + d1) / 2);
    // ceiling medallion lamps over the aisle (glow comes from the real lights placed in placeLights)
    for (let i = 0; i < (this.lo ? 1 : 2); i++) {
      const x = x0 + L * (this.lo ? 0.5 : i ? 0.72 : 0.3);
      K.cyl(M.brass, 0.22, 0.05, x, h - 0.025, zc, { seg: 20 }); K.cyl(M.bulb, 0.16, 0.02, x, h - 0.06, zc, { seg: 20 });
    }
    // group signs above each run of a group
    for (const g of this.groups) {
      const a = Math.min(...g.slots.map((s) => s.u - s.w / 2)), b = Math.max(...g.slots.map((s) => s.u + s.w / 2));
      const u = (a + b) / 2, wx = g.wall === 'n' ? x0 + ENTRY + u : xE - END - u;
      K.push(wx, 0, g.wall === 'n' ? ZN : ZS, g.wall === 'n' ? 0 : PI);
      const sw = Math.min(1.7, Math.max(1.1, b - a - 0.1));
      K.box(C.lacq, sw + 0.06, sw * 104 / 560 + 0.06, 0.03, 0, 2.92, 0.02);
      this.plate(K, `grp:${g.key}:${g.wall}`, sw, sw * 104 / 560, 0, 2.92, 0.037);
      K.pop();
    }
  }

  /** Light cone (fake spotlight) from `a` to `b` in the Kit's current frame. */
  cone(K, a, b, r, col) {
    const dir = new THREE.Vector3().subVectors(a, b), L = dir.length();
    const g = new THREE.CylinderGeometry(0.035, r, L, 20, 1, true);
    colorAttr(g, col, (i, pos) => Math.pow(clamp((pos.getY(i) + L / 2) / L, 0, 1), 1.7));
    g.deleteAttribute('uv'); g.deleteAttribute('normal');
    _q.setFromUnitVectors(_up, dir.normalize());
    _m4.compose(_v.addVectors(a, b).multiplyScalar(0.5), _q, _one);
    g.applyMatrix4(K.top.clone().multiply(_m4));
    K.raw(g, this.C.cone);
  }
  pool(K, x, y, z, r, col, vertical = false) {
    const g = colorAttr(new THREE.PlaneGeometry(r * 2, r * 2), col);
    g.deleteAttribute('normal');
    K.put(g, this.C.pool, x, y, z, vertical ? 0 : -PI / 2, 0, 0);
  }
  toWorld(K, x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(K.top); }

  /** One display slot (Kit frame: wall base at the slot centre, +z into the hall, +x to the viewer's right). */
  slot(K, S) {
    const C = this.C, M = this.room.M, h = HALL.h, s = S.s, lv = s.lv, w = S.w;
    const p = this.proto(s.id), sz = p.size;
    K.push(S.x, 0, S.z, S.ry);
    let ph, pw, pd, top;
    const front = (z) => ZI + z / 2 + 0.004;
    if (lv === 0) {
      ph = 0.64; pw = Math.min(w * 0.7, Math.max(0.42, sz.x + 0.12)); pd = 0.5;
      K.box(M.black, pw + 0.03, 0.05, pd + 0.03, 0, 0.025, ZI);
      K.box(C.plinth0, pw, ph - 0.05, pd, 0, 0.05 + (ph - 0.05) / 2, ZI);
      top = ph;
      this.place(K, p, 0, top, ZI, { mat: C.sil });
      this.plate(K, `slot:${s.id}`, 0.3, 0.105, 0, ph * 0.58, front(pd));
      K.box(C.plinth0, 0.46, 0.3, 0.012, 0, INFO_Y, 0.006);   // empty caption placard
      for (const y of [-1, 1]) K.box(M.steelD, 0.48, 0.014, 0.02, 0, INFO_Y + y * 0.15, 0.012);
      for (const x of [-1, 1]) K.box(M.steelD, 0.014, 0.3, 0.02, x * 0.23, INFO_Y, 0.012);
    } else if (lv === 1) {
      ph = 0.76; pw = Math.min(w * 0.74, Math.max(0.46, sz.x + 0.16)); pd = 0.52;
      K.box(M.steelD, pw + 0.02, 0.06, pd + 0.02, 0, 0.03, ZI);
      K.box(C.plinth1, pw, ph - 0.06 - 0.014, pd, 0, 0.06 + (ph - 0.074) / 2, ZI);
      K.box(M.steelD, pw + 0.01, 0.014, pd + 0.01, 0, ph - 0.007, ZI);
      const r = clamp(Math.max(sz.x, sz.z) / 2 + 0.03, 0.08, Math.min(pw, pd) / 2 - 0.02);
      K.cyl(M.steel, r, 0.014, 0, ph + 0.007, ZI, { seg: 18 });
      top = ph + 0.014;
      this.place(K, p, 0, top, ZI);
      this.plate(K, `slot:${s.id}`, 0.3, 0.105, 0, ph * 0.6, front(pd));
      this.plate(K, `info:${s.id}`, 0.44, 0.28, 0, INFO_Y, 0.008);
      for (const x of [-1, 1]) K.sphere(M.brass, 0.008, x * 0.2, INFO_Y + 0.12, 0.012, 6);
    } else if (lv === 2) {
      ph = 0.8; pw = Math.min(w * 0.82, Math.max(0.5, sz.x + 0.22)); pd = 0.56;
      K.box(M.black, pw + 0.02, 0.07, pd + 0.02, 0, 0.035, ZI);
      K.box(C.wood, pw, ph - 0.07 - 0.03, pd, 0, 0.07 + (ph - 0.1) / 2, ZI);
      K.box(M.brass, pw + 0.014, 0.03, pd + 0.014, 0, ph - 0.015, ZI);
      K.box(M.brass, pw + 0.006, 0.012, pd + 0.006, 0, 0.076, ZI);
      // glass case with brass edges + LED strip
      const cw = clamp(sz.x + 0.16, 0.3, pw - 0.03), cd = clamp(sz.z + 0.16, 0.26, pd - 0.03), ch = sz.y + 0.14, y0 = ph + 0.024;
      K.box(C.wood, cw + 0.02, 0.024, cd + 0.02, 0, ph + 0.012, ZI);
      K.box(C.glass, cw, ch, cd, 0, y0 + ch / 2, ZI);
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.box(M.brass, 0.012, ch, 0.012, x * cw / 2, y0 + ch / 2, ZI + z * cd / 2);
      for (const z of [-1, 1]) K.box(M.brass, cw + 0.012, 0.014, 0.014, 0, y0 + ch, ZI + z * cd / 2);
      for (const x of [-1, 1]) K.box(M.brass, 0.014, 0.014, cd, x * cw / 2, y0 + ch, ZI);
      K.box(M.strip, cw * 0.8, 0.008, 0.012, 0, y0 + ch - 0.014, ZI + cd / 2 - 0.02);
      top = y0;
      this.place(K, p, 0, top, ZI);
      this.plate(K, `slot:${s.id}`, 0.31, 0.108, 0, ph * 0.58, front(pd));
      K.box(C.wood, 0.56, 0.38, 0.03, 0, INFO_Y, 0.015);
      for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.box(M.brass, 0.04, 0.04, 0.034, x * 0.26, INFO_Y + y * 0.17, 0.016);
      this.plate(K, `info:${s.id}`, 0.5, 0.32, 0, INFO_Y, 0.031);
      K.box(M.brass, 0.34, 0.025, 0.025, 0, INFO_Y + 0.26, 0.09); K.box(M.brass, 0.02, 0.02, 0.08, 0, INFO_Y + 0.26, 0.05);
      K.box(M.strip, 0.3, 0.006, 0.012, 0, INFO_Y + 0.246, 0.09);
      this.pool(K, 0, INFO_Y + 0.02, 0.034, 0.42, new THREE.Color(0xcfe0ff).multiplyScalar(0.13), true);
      // soft cool spot from the ceiling track
      const fz = 1.31, fy = h - 0.08;
      K.cyl(M.black, 0.045, 0.1, 0, fy - 0.03, fz, { seg: 10, rx: -0.5 }); K.cyl(M.strip, 0.035, 0.01, 0, fy - 0.08, fz - 0.03, { seg: 10, rx: -0.5 });
      this.cone(K, new THREE.Vector3(0, fy - 0.09, fz - 0.04), new THREE.Vector3(0, y0 + sz.y * 0.4, ZI), Math.max(cw, cd) * 0.55, new THREE.Color(0x9cbcff).multiplyScalar(0.16));
      this.pool(K, 0, 0.006, ZI + pd / 2 + 0.25, 0.42, new THREE.Color(0x9cbcff).multiplyScalar(0.22));
      this.pool(K, 0, y0 + 0.003, ZI, Math.max(cw, cd) * 0.5, new THREE.Color(0xc8dcff).multiplyScalar(0.32));
    } else {
      // Lv3 — black lacquer & gold pedestal, velvet back panel, glass dome / gold case, turntable, warm spot, sparkles
      ph = 0.88; pw = Math.min(w * 0.88, Math.max(0.56, sz.x + 0.26)); pd = 0.6;
      K.box(C.lacq, pw + 0.1, 0.06, pd + 0.1, 0, 0.03, ZI);
      K.box(M.gold, pw + 0.104, 0.012, pd + 0.104, 0, 0.066, ZI);
      K.box(C.lacq, pw, ph - 0.072 - 0.034, pd, 0, 0.072 + (ph - 0.106) / 2, ZI);
      K.box(M.gold, pw + 0.016, 0.034, pd + 0.016, 0, ph - 0.017, ZI);
      K.box(M.gold, pw + 0.004, 0.01, pd + 0.004, 0, ph * 0.56, ZI);
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.box(M.gold, 0.022, ph - 0.12, 0.022, x * (pw / 2), 0.072 + (ph - 0.12) / 2, ZI + z * (pd / 2));
      K.box(C.velvet, pw - 0.04, 0.018, pd - 0.04, 0, ph + 0.009, ZI);
      // velvet back panel with a gold frame on the wall
      const bw = Math.min(w * 0.9, pw + 0.24), bh = 1.64, by = ph + 0.04 + bh / 2;
      K.box(C.velvet, bw, bh, 0.016, 0, by, 0.012);
      for (const y of [-1, 1]) K.box(M.gold, bw + 0.05, 0.028, 0.03, 0, by + y * bh / 2, 0.02);
      for (const x of [-1, 1]) K.box(M.gold, 0.028, bh, 0.03, x * bw / 2, by, 0.02);
      K.torus(M.gold, 0.05, 0.008, 0, by + bh / 2 + 0.07, 0.02); K.sphere(M.gold, 0.02, 0, by + bh / 2 + 0.07, 0.025, 8);
      K.box(M.gold, 0.56, 0.38, 0.016, 0, INFO_Y, 0.026);
      this.plate(K, `info:${s.id}`, 0.52, 0.333, 0, INFO_Y, 0.0355);
      // turntable disc (static) + item on a spinning group
      const r = clamp(Math.hypot(sz.x, sz.z) / 2 + 0.02, 0.1, Math.min(pw, pd) / 2 - 0.03);
      K.cyl(M.gold, r, 0.02, 0, ph + 0.028, ZI, { seg: 28 });
      top = ph + 0.038;
      const wide = p.wide;
      if (!wide) {   // glass dome
        const dr = clamp(Math.hypot(sz.x, sz.z) / 2 + 0.05, 0.13, pd / 2 - 0.005), ch = Math.max(sz.y + 0.08, dr * 0.6);
        const cyl = new THREE.CylinderGeometry(dr, dr, ch, 32, 1, true);
        K.put(cyl, C.glass, 0, ph + 0.02 + ch / 2, ZI);
        K.put(new THREE.SphereGeometry(dr, 32, 10, 0, PI * 2, 0, PI / 2), C.glass, 0, ph + 0.02 + ch, ZI);
        K.torus(M.gold, dr + 0.006, 0.012, 0, ph + 0.028, ZI, PI / 2);
        K.torus(M.gold, dr + 0.002, 0.007, 0, ph + 0.02 + ch, ZI, PI / 2);
        K.sphere(M.gold, 0.022, 0, ph + 0.02 + ch + dr + 0.012, ZI, 10);
        S.dome = { r: dr, y0: ph + 0.04, y1: ph + 0.02 + ch + dr * 0.7 };
      } else {       // long gold-framed case
        const cw = clamp(sz.x + 0.14, 0.3, pw - 0.02), cd = clamp(sz.z + 0.16, 0.26, pd - 0.02), ch = sz.y + 0.14, y0 = ph + 0.018;
        K.box(C.glass, cw, ch, cd, 0, y0 + ch / 2, ZI);
        for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.box(M.gold, 0.018, ch, 0.018, x * cw / 2, y0 + ch / 2, ZI + z * cd / 2);
        for (const z of [-1, 1]) for (const y of [y0, y0 + ch]) K.box(M.gold, cw + 0.018, 0.018, 0.018, 0, y, ZI + z * cd / 2);
        for (const x of [-1, 1]) for (const y of [y0, y0 + ch]) K.box(M.gold, 0.018, 0.018, cd, x * cw / 2, y, ZI);
        K.box(M.gold, 0.12, 0.03, 0.03, 0, y0 + ch + 0.03, ZI + cd / 2);
        S.dome = { r: Math.min(cw, cd) / 2, y0: ph + 0.04, y1: y0 + ch, wx: cw / 2 };
      }
      this.plate(K, `slot:${s.id}`, 0.34, 0.119, 0, ph * 0.38, front(pd));
      // warm spot + glow
      const fz = 1.31, fy = h - 0.08;
      K.cyl(M.black, 0.055, 0.12, 0, fy - 0.035, fz, { seg: 12, rx: -0.5 }); K.torus(M.gold, 0.055, 0.008, 0, fy - 0.09, fz - 0.03, -0.5 + PI / 2);
      K.cyl(M.bulb, 0.042, 0.01, 0, fy - 0.095, fz - 0.035, { seg: 12, rx: -0.5 });
      const warm = new THREE.Color(0xffc46a);
      this.cone(K, new THREE.Vector3(0, fy - 0.1, fz - 0.05), new THREE.Vector3(0, top + sz.y * 0.45, ZI), Math.max(0.3, r * 1.6), warm.clone().multiplyScalar(0.26));
      this.pool(K, 0, 0.006, ZI + pd / 2 + 0.32, 0.62, warm.clone().multiplyScalar(0.42));
      this.pool(K, 0, by + 0.05, 0.024, Math.min(0.62, bw * 0.55), warm.clone().multiplyScalar(0.34), true);
      this.pool(K, 0, ph + 0.022, ZI, r * 1.5, warm.clone().multiplyScalar(0.4));
      // turntable group (outside the merge so it can spin)
      const base = this.toWorld(K, 0, top, ZI);
      const tt = new THREE.Group(); tt.position.copy(base); tt.rotation.y = S.ry;
      const spin = new THREE.Group(); tt.add(spin);
      const tk = new this.lib.Kit(); this.place(tk, p, 0, 0, 0); tk.bake(spin);
      this.g.add(tt);
      const ph0 = (S.x * 1.7) % 6;
      if (wide) this.anims.push((t) => { spin.rotation.y = Math.sin(t * 0.45 + ph0) * 0.32; });
      else this.anims.push((t) => { spin.rotation.y = t * 0.42 + ph0; });
      // sparkles inside the dome / case
      const n = this.lo ? 4 : 8;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * PI * 2, rr = Math.sqrt(Math.random()) * S.dome.r * 0.85;
        const lx = S.dome.wx ? (Math.random() * 2 - 1) * S.dome.wx * 0.9 : Math.cos(a) * rr;
        const lz = S.dome.wx ? (Math.random() * 2 - 1) * S.dome.r * 0.8 : Math.sin(a) * rr;
        this.sparkPts.push({ p: this.toWorld(K, lx, S.dome.y0 + Math.random() * (S.dome.y1 - S.dome.y0), ZI + lz), ph: Math.random() * 10, sp: 0.7 + Math.random() * 1.4 });
      }
    }
    // pick box + anchors for the camera / effects
    const hb = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 1.9, 0.9), C.hit);
    hb.position.copy(this.toWorld(K, 0, 0.95, 0.46)); hb.rotation.y = S.ry; hb.updateMatrixWorld(true);
    hb.userData = { kind: 'slot', id: s.id, box: [w * 0.94, 1.9, 0.9] };
    this.g.add(hb); this.picks.push(hb);
    const item = this.toWorld(K, 0, top + sz.y * 0.5, ZI);
    const nrm = new THREE.Vector3(0, 0, 1).applyAxisAngle(_up, S.ry);
    this.slots.set(s.id, { ...S, item, nrm, top: this.toWorld(K, 0, top, ZI) });
    K.pop();
  }

  knifeWall(K, melee, owned, lay) {
    const C = this.C, M = this.room.M, P = this.profile;
    const { xE } = lay;
    const PW = Math.min(4.2, ZS - ZN - 1.5), PH = 1.42, y0 = 0.98;
    K.push(xE, 0, HALL.zc, -PI / 2);
    K.box(C.lacq, PW + 0.36, PH + 0.34, 0.05, 0, y0 + PH / 2, 0.025);
    K.box(C.velvet, PW, PH, 0.02, 0, y0 + PH / 2, 0.06);
    for (const y of [-1, 1]) K.box(M.gold, PW + 0.06, 0.03, 0.03, 0, y0 + PH / 2 + y * PH / 2, 0.075);
    for (const x of [-1, 1]) K.box(M.gold, 0.03, PH, 0.03, x * PW / 2, y0 + PH / 2, 0.075);
    // hall title sign + strip light over the panel
    K.box(C.lacq, 2.0, 0.36, 0.04, 0, y0 + PH + 0.42, 0.02);
    this.plate(K, 'hall', 1.92, 1.92 * 180 / 1100, 0, y0 + PH + 0.42, 0.042);
    K.box(M.black, PW, 0.04, 0.1, 0, y0 + PH + 0.13, 0.1); K.box(M.strip, PW - 0.1, 0.012, 0.03, 0, y0 + PH + 0.106, 0.13);
    this.pool(K, 0, y0 + PH * 0.62, 0.073, PW * 0.55, new THREE.Color(0xffd8a0).multiplyScalar(0.12), true);
    // grid: as large as the panel allows for this many knives
    const n = Math.max(1, melee.length);
    let best = null;
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols), cw = PW / cols, ch = PH / rows;
      const len = Math.min(cw * 0.8, ch * 2.1, 0.62);
      if (!best || len > best.len + 1e-6 || (Math.abs(len - best.len) < 1e-6 && rows < best.rows)) best = { cols, rows, cw, ch, len };
    }
    const { cols, cw, ch, len } = best;
    melee.forEach((id, i) => {
      const col = i % cols, row = (i / cols) | 0;
      const cx = -PW / 2 + cw * (col + 0.5), cy = y0 + PH - ch * (row + 0.5) + ch * 0.08;
      const own = owned.has(id);
      const p = this.knifeProto(id, own ? P.melee?.skins?.[id] : null);
      if (p) this.place(K, p, cx, cy, 0.1, { s: len, mat: own ? null : C.sil });
      for (const dx of [-0.32, 0.32]) K.box(own ? M.brass : M.steelD, 0.018, 0.018, 0.05, cx + dx * len, cy - 0.035, 0.085);
      const tw = Math.min(cw * 0.7, 0.26);
      this.plate(K, `knife:${id}`, tw, tw * 60 / 240, cx, cy - ch * 0.36, 0.073);
      const hb = new THREE.Mesh(new THREE.BoxGeometry(cw * 0.96, ch * 0.96, 0.3), C.hit);
      hb.position.copy(this.toWorld(K, cx, cy - ch * 0.05, 0.15)); hb.rotation.y = -PI / 2; hb.updateMatrixWorld(true);
      hb.userData = { kind: 'knife', id, box: [cw * 0.96, ch * 0.96, 0.3] };
      this.g.add(hb); this.picks.push(hb);
      this.knives.set(id, { item: this.toWorld(K, cx, cy, 0.1), nrm: new THREE.Vector3(-1, 0, 0) });
    });
    K.pop();
  }

  makeSparks() {
    const pts = this.sparkPts || [];
    if (!pts.length) return;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(pts.length * 3), col = new Float32Array(pts.length * 3);
    pts.forEach((s, i) => { pos.set([s.p.x, s.p.y, s.p.z], i * 3); });
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.PointsMaterial({ size: 0.07, map: this.sparkTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, sizeAttenuation: true });
    this.dyn.mats.push(m);
    this.sparks = new THREE.Points(g, m); this.sparks.frustumCulled = false;
    this.g.add(this.sparks);
  }

  placeLights() {
    const L = this.L, x0 = HALL.x0;
    this.lights.forEach((l, i) => {
      const x = x0 + L * (this.lights.length === 1 ? 0.5 : i ? 0.72 : 0.3);
      l.position.set(x, HALL.h - 0.3, HALL.zc);
      l.distance = Math.max(7.5, L * 0.62);
    });
  }

  // ------------------------------------------------------------ per frame
  /** k = generator power 0..1 (hideout3d updateLights). */
  setPower(k) {
    this.k = k;
    const p = 0.35 + 0.65 * k;
    for (const l of this.lights) l.intensity = (this.lo ? 36 : 25) * p;
    this.C.cone.color.setScalar(0.4 + 0.6 * k);
    this.C.pool.color.setScalar(0.45 + 0.55 * k);
    if (this.plateMat) this.plateMat.emissiveIntensity = 0.3 + 0.2 * k;
  }

  frame(t, dt) {
    for (const f of this.anims) f(t, dt);
    if (this.sparks) {
      const col = this.sparks.geometry.attributes.color, pts = this.sparkPts, c = col.array;
      for (let i = 0; i < pts.length; i++) {
        const s = pts[i], v = Math.pow(Math.max(0, Math.sin(t * s.sp + s.ph)), 10) * (0.5 + 0.5 * this.k);
        c[i * 3] = v; c[i * 3 + 1] = v * 0.85; c[i * 3 + 2] = v * 0.55;
      }
      col.needsUpdate = true;
    }
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.t += dt;
      if (!f.step(f.t, dt)) { f.dispose(); this.fx.splice(i, 1); }
    }
    if (this.hl.visible) this.hlMat.opacity = 0.55 + 0.35 * Math.sin(t * 5);
  }

  /** Level-up burst at a slot: flash sprite + rising sparks. */
  levelUpFx(id) {
    const S = this.slots.get(id); if (!S) return;
    const sm = new THREE.SpriteMaterial({ map: this.glowTex, color: 0xffd890, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const sp = new THREE.Sprite(sm); sp.position.copy(S.item); this.fxG.add(sp);
    const n = this.lo ? 24 : 48;
    const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) {
      pos.set([S.item.x, S.item.y, S.item.z], i * 3);
      const a = Math.random() * PI * 2, sp2 = 0.3 + Math.random() * 0.9;
      vel.push(new THREE.Vector3(Math.cos(a) * sp2 * 0.6, 0.6 + Math.random() * 1.4, Math.sin(a) * sp2 * 0.6));
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pm = new THREE.PointsMaterial({ size: 0.06, map: this.sparkTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const pts = new THREE.Points(g, pm); pts.frustumCulled = false; this.fxG.add(pts);
    this.fx.push({
      t: 0,
      step: (t, dt) => {
        const k = t / 1.9;
        sp.scale.setScalar(0.3 + Math.min(1, t * 3) * 2.2); sm.opacity = Math.max(0, 1 - t * 1.4);
        const P = g.attributes.position.array, Cc = g.attributes.color.array;
        for (let i = 0; i < n; i++) {
          const v = vel[i]; v.y -= dt * 0.9;
          P[i * 3] += v.x * dt; P[i * 3 + 1] += v.y * dt; P[i * 3 + 2] += v.z * dt;
          const b = Math.max(0, 1 - k) * (0.6 + 0.4 * Math.sin(t * 20 + i));
          Cc[i * 3] = b; Cc[i * 3 + 1] = b * 0.82; Cc[i * 3 + 2] = b * 0.45;
        }
        g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
        return k < 1;
      },
      dispose: () => { this.fxG.remove(sp, pts); sm.dispose(); g.dispose(); pm.dispose(); },
    });
  }

  // ------------------------------------------------------------ picking / UI data
  highlight(pick) {
    if (!pick) { this.hl.visible = false; return; }
    const [w, h, d] = pick.userData.box;
    this.hl.matrix.copy(pick.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(0, 0.012, 0)).multiply(new THREE.Matrix4().makeScale(w * 1.03, h * 0.985, d * 1.03));
    this.hl.matrixWorldNeedsUpdate = true;
    this.hl.visible = true;
  }

  /** Close-up camera spot for a slot / knife: { p, t, fov }. */
  closeup(kind, id, panel = false) {
    const S = kind === 'knife' ? this.knives.get(id) : this.slots.get(id);
    if (!S) return null;
    if (kind === 'knife') {
      const p = S.item.clone().addScaledVector(S.nrm, 1.35); p.y = clamp(S.item.y + 0.32, 1.3, 1.9);
      return { p: p.toArray(), t: S.item.toArray(), fov: 44 };
    }
    // whole display (plinth plate → caption panel) in view; with the deposit panel open the item sits left of centre
    const t = S.item.clone(); t.y = Math.max(0.98, S.item.y - 0.12);
    if (panel) t.addScaledVector(new THREE.Vector3(0, 1, 0).cross(S.nrm), 0.3);   // screen-right = up × nrm
    const p = t.clone().addScaledVector(S.nrm, S.w > 1.1 ? 2.75 : 2.45); p.y = clamp(S.item.y + 0.3, 1.35, 1.85);
    return { p: p.toArray(), t: t.toArray(), fov: 46 };
  }

  /** Index of the camera stop that shows a slot (for nav after a close-up). */
  stopOf(id) {
    const S = this.slots.get(id); if (!S) return 0;
    let best = 0, bd = Infinity;
    this.stops.forEach((s, i) => { if (s.wall !== S.wall) return; const d = Math.abs(s.p[0] - S.x); if (d < bd) { bd = d; best = i; } });
    return best;
  }

  summary() {
    const L = this.list || [];
    return { total: L.length, shown: L.filter((x) => x.lv > 0).length, levels: L.reduce((t, x) => t + x.lv, 0), maxLevels: L.length * SHELF_MAX, knives: this.owned?.size || 0, knivesTotal: this.melee?.length || 0 };
  }

  /** Copies the deposit button would use now (0 = can't), plus the reason when it can't. */
  depositPlan(st) {
    if (st.max) return { n: 0, why: '最大レベルに到達している' };
    if (st.firNeeded && st.haveFir < 1) return { n: 0, why: st.have > 0 ? '1個目は出撃で持ち帰った物が必要（いまある物は購入品）' : '1個目は出撃で持ち帰った物が必要' };
    if (st.have < 1) return { n: 0, why: '倉庫にも持ち物にもこのアイテムがない' };
    return { n: Math.min(st.toNext, st.have), why: '' };
  }

  reqHTML(st) {
    if (st.max) return '<span class="ok">最大レベル（豪華展示）</span>';
    if (st.firNeeded) return `<span class="${st.haveFir > 0 ? 'req' : 'warn'}">1個目は持ち帰った物が必要</span>`;   // red only when none is in the stash
    return `<span class="req">Lvアップまであと ${st.toNext}個</span>`;
  }

  tipHTML(pick) {
    const P = this.profile, u = pick?.userData; if (!P || !u) return '';
    if (u.kind === 'knife') {
      const d = ITEMS[u.id], own = this.owned?.has(u.id), sel = P.melee?.sel === u.id;
      return `<b class="nm">${esc(d?.name || u.id)}</b>${own ? `<span class="ok">所持${sel ? '・装備中' : ''}</span>` : '<span class="warn">未所持</span>'}${d?.bossOnly ? '<br><span class="have">ボス討伐の戦利品</span>' : ''}`;
    }
    const st = shelfState(P, u.id);
    return `<b class="nm">${esc(st.d?.name || u.id)}</b>${starsHTML(st.lv)}<span class="lv">${st.lv ? `Lv${st.lv}/${SHELF_MAX}` : '未展示'}</span><br>${this.reqHTML(st)}<br><span class="have">${haveText(st)}</span><span class="hint">クリックで飾る / CLICK TO DISPLAY</span>`;
  }

  panelHTML(id) {
    const P = this.profile, st = shelfState(P, id), d = st.d || {};
    const plan = this.depositPlan(st);
    const pips = [];
    for (let i = 0; i < SHELF_CUM[SHELF_MAX]; i++) { if (SHELF_CUM.includes(i) && i) pips.push('<i class="gap"></i>'); pips.push(`<i class="${i < st.n ? 'on' : ''}"></i>`); }
    const col = RARITY[rarityOf(id)]?.color || '#e8323c';
    let icon = ''; try { icon = itemIcon(id); } catch (e) { /* */ }
    const dates = [st.at ? `初展示 ${fmtDate(st.at)}` : '', ...st.lvAt.map((t, i) => (t && i ? `Lv${i + 1} ${fmtDate(t)}` : '')).filter(Boolean)].filter(Boolean).join(' · ');
    const grp = SHELF_GROUPS.find((g) => g.key === st.group)?.jp || '';
    const partial = plan.n > 0 && plan.n < st.toNext ? `<div class="h3d-cp-note">${plan.n}個を飾る（Lvアップまで残り ${st.toNext - plan.n}個）</div>` : '';
    return `<div class="h3d-cp" style="--tint:${col}" data-h3d-cp="${esc(id)}">
      <button class="h3d-cp-x" type="button" data-h3d-coll="close" title="閉じる">×</button>
      <div class="h3d-cp-head"><i class="h3d-cp-ico">${icon}</i><div><b>${esc(d.name || id)}</b><em>${esc(grp)} · ${esc(RARITY[rarityOf(id)]?.name || '')}</em>${starsHTML(st.lv)} <span class="lv">${LV_JP[st.lv]}</span></div></div>
      <div class="h3d-cp-pips">${pips.join('')}</div>
      <div class="h3d-cp-row">${this.reqHTML(st)}</div>
      <div class="h3d-cp-row have">${haveText(st)}</div>
      ${dates ? `<div class="h3d-cp-row date">${dates}</div>` : ''}
      <button class="gz-btn gz-btn-primary h3d-cp-go" type="button" data-h3d-coll="deposit" ${plan.n ? '' : 'disabled'}>${plan.n ? `飾る（${plan.n}個使う）` : st.max ? '最大レベル' : '飾る'}</button>
      ${st.max ? '<div class="h3d-cp-note">豪華展示に到達 — これ以上は飾れない</div>' : plan.why ? `<div class="h3d-cp-why">${esc(plan.why)}</div>` : partial || '<div class="h3d-cp-note">飾った物は手元に戻らない</div>'}
    </div>`;
  }

  stats() {
    let tris = 0, meshes = 0;
    this.g.traverse((o) => { if (o.isMesh && o.material?.visible !== false) { meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
    return { hallL: +this.L.toFixed(2), hallMeshes: meshes, hallTris: Math.round(tris), hallBuilds: this.builds, hallBuildMs: this.buildMs, slots: this.slots.size, knives: this.knives.size, protos: this.protos.size };
  }

  dispose() {
    this.dead = true;
    for (const f of this.fx) f.dispose();
    this.fx = [];
    this.clear();
    for (const p of this.protos.values()) for (const q of p.parts) q.geo.dispose();
    this.protos.clear();
    for (const m of this.mats) m.dispose();   // tint / icon materials are in this.mats too
    for (const t of this.texs) t.dispose();
    this.hl.geometry.dispose();
    this.mats = []; this.texs = []; this.tints.clear(); this.iconMats.clear();
    for (const l of this.lights) l.removeFromParent();
    this.g.removeFromParent(); this.fxG.removeFromParent(); this.hl.removeFromParent();
  }
}
