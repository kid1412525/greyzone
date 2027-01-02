// 拠点のボス討伐棚: 全ボスを マップ(列) × ボス(段) で並べる。倒した相手は遺品（その人の近接武器）・名前・撃破数、まだの相手は布をかぶせて伏せる。
// 記録から出すだけで、品は使わない。形は部屋のまとめ描き (Kit) に入れる: 遺品は全部で1枚の材質、札は全部で1枚の絵。
import * as THREE from 'three';
import { BOSSES } from './bosses.js';
import { ITEMS } from './items.js';
import { MAPS, MAP_ORDER } from './maps/index.js';
import { bossCollection } from './collection.js';

/** 遺品が `l_<名前>` ではないボス。近接の3つは持ち帰っていれば実物（塗装つき）を置く。 */
export const TROPHY_OF = { cmd: 'l_cmdkey', snp: 'l_optic', brt: 'w_onikudaki', kng: 'l_kongo', hsm: 'w_tsurara', obr: 'w_oborozuki', kur: 'l_kuroshio', ymn: 'l_yamanari', szr: 'l_suzuran', rai: 'l_raicho', ndr: 'l_nadare', mgr: 'l_mogura', srn: 'l_shiranui', gnt: 'l_gento', fka: 'l_fuka', yak: 'l_yako', ikr: 'l_ikari', skm: 'l_sekimori', kmb: 'l_kumabachi', kdm: 'l_kodama', gsk: 'l_gesshoku', ori: 'l_orihime', rsn: 'l_rashin', tnb: 'l_tenbin', hkn: 'l_hakuen', nwk: 'l_nowaki', tob: 'l_tobi', rej: 'l_reiji' };

/** 撃破数: 図鑑の記録と戦績の多いほう（どちらのセーブでも出る）。 */
export function bossKills(p) {
  const by = p?.stats?.bossKillsBy || {}, out = {};
  for (const b of bossCollection(p)) out[b.id] = Math.max(b.total, by[b.id] || 0);
  return out;
}
/** 棚の並び: [{ map, bosses: [{ id, name, kills }] }] */
export function bossShelf(p) {
  const kills = bossKills(p), list = bossCollection(p);
  const maps = [...MAP_ORDER, ...new Set(list.map((b) => b.map || 'outskirts').filter((m) => !MAP_ORDER.includes(m)))];
  return maps.map((map) => ({ map, bosses: list.filter((b) => (b.map || 'outskirts') === map).map((b) => ({ id: b.id, name: b.name, kills: kills[b.id] })) })).filter((c) => c.bosses.length);
}

// ------------------------------------------------------------ relic shapes (metres; y = 0 is the shelf floor, +z is the front)
const STEEL = 0x8a8f92, DARK = 0x2a2c2e, BRASS = 0xc09a46, WOOD = 0x8a5f36, LEATHER = 0x6a4426, RED = 0x9a2a22, ORANGE = 0xd8761e, GLASS = 0x9fd8e0, WHITE = 0xe6e0cc, GREEN = 0x2fa676;
const PI = Math.PI;

/** b: box, c: cylinder, s: sphere (half = dome), t: torus (arc). Every piece rests on the floor or on another piece. */
const SHAPES = {
  l_cmdkey: ({ b, t }) => { b(0.16, 0.03, 0.08, 0, 0.015, 0, DARK); b(0.11, 0.16, 0.015, 0, 0.11, 0, RED); b(0.04, 0.035, 0.005, -0.015, 0.13, 0.01, BRASS); b(0.08, 0.012, 0.005, 0, 0.07, 0.01, WHITE); t(0.035, 0.006, 0, 0.222, 0, STEEL); },
  l_optic: ({ b, c }) => { b(0.2, 0.025, 0.09, 0, 0.012, 0, DARK); for (const x of [-0.055, 0.055]) b(0.02, 0.06, 0.06, x, 0.055, 0, STEEL); c(0.05, 0.2, 0, 0.12, 0, DARK, 'x'); c(0.056, 0.025, 0.09, 0.12, 0, STEEL, 'x'); c(0.038, 0.012, 0.106, 0.12, 0, GLASS, 'x'); b(0.06, 0.03, 0.05, -0.03, 0.18, 0, 0x3c5a6a); },
  l_kongo: ({ b, c }) => { c(0.095, 0.035, 0, 0.018, 0, DARK, 'y', 8); c(0.05, 0.15, 0, 0.11, 0, ORANGE); c(0.07, 0.03, 0, 0.2, 0, DARK, 'y', 8); for (const [x, z] of [[-0.065, 0], [0.065, 0], [0, -0.065], [0, 0.065]]) c(0.009, 0.165, x, 0.112, z, STEEL); },
  l_kuroshio: ({ b, c, t }) => { b(0.22, 0.025, 0.09, 0, 0.012, 0, WOOD); t(0.11, 0.012, 0, 0.16, 0, BRASS, 0, 0, PI * 0.5, PI * 1.25); for (const a of [-0.72, 0.72]) b(0.014, 0.17, 0.012, Math.sin(a) * 0.055, 0.16 - Math.cos(a) * 0.055, 0, BRASS, a); c(0.022, 0.1, 0.025, 0.15, 0.015, BRASS, 'x'); b(0.03, 0.05, 0.02, 0, 0.038, 0, DARK); },
  l_yamanari: ({ b, c }) => { b(0.17, 0.12, 0.11, 0, 0.06, 0, 0x8a5a2e); b(0.18, 0.015, 0.12, 0, 0.128, 0, DARK); c(0.012, 0.1, 0, 0.18, 0, STEEL); c(0.016, 0.13, 0, 0.235, 0, WOOD, 'x'); b(0.07, 0.035, 0.005, 0, 0.06, 0.058, BRASS); for (const x of [-0.055, 0.055]) c(0.012, 0.02, x, 0.145, 0.03, BRASS); },
  l_suzuran: ({ b, c, t }) => { b(0.23, 0.13, 0.11, 0, 0.065, 0, LEATHER); c(0.055, 0.23, 0, 0.13, 0, 0x7a5230, 'x'); t(0.05, 0.011, 0, 0.18, 0, DARK, 0, 0, 0, PI); b(0.035, 0.04, 0.01, 0, 0.12, 0.06, BRASS); for (const x of [-0.075, 0.075]) b(0.016, 0.132, 0.113, x, 0.066, 0, DARK); },
  l_orihime: ({ b, c }) => { b(0.2, 0.025, 0.08, 0, 0.012, 0, DARK); b(0.016, 0.1, 0.03, 0.03, 0.075, 0, STEEL); c(0.026, 0.13, -0.02, 0.13, 0, 0xb5561c, 'x'); c(0.012, 0.09, 0.09, 0.13, 0, STEEL, 'x'); c(0.006, 0.04, 0.155, 0.13, 0, GLASS, 'x'); b(0.03, 0.07, 0.025, -0.055, 0.075, 0, DARK, 0.25); },
  l_sekimori: ({ b, c }) => { b(0.18, 0.02, 0.08, 0, 0.01, 0, DARK); for (const x of [-0.08, 0.08]) b(0.016, 0.24, 0.016, x, 0.13, 0, DARK); b(0.176, 0.016, 0.016, 0, 0.256, 0, DARK); b(0.095, 0.15, 0.018, 0, 0.13, 0, WOOD); for (const x of [-0.03, 0.03]) b(0.006, 0.05, 0.006, x, 0.228, 0, WHITE); b(0.055, 0.055, 0.004, 0, 0.13, 0.011, DARK); b(0.03, 0.008, 0.006, 0, 0.13, 0.012, WHITE); },
  l_hakuen: ({ b, c, t }) => { b(0.16, 0.035, 0.09, 0, 0.018, 0, 0x5a141a); t(0.045, 0.014, 0, 0.215, 0, BRASS); c(0.014, 0.14, 0, 0.1, 0, BRASS); b(0.045, 0.018, 0.018, 0.028, 0.055, 0, BRASS); b(0.03, 0.018, 0.018, 0.022, 0.09, 0, BRASS); },
  l_fuka: ({ b, c, t }) => { b(0.15, 0.025, 0.09, 0, 0.012, 0, DARK); b(0.06, 0.03, 0.05, 0, 0.038, 0, 0xa8683a); c(0.095, 0.018, 0, 0.14, 0, 0x35606a, 'z', 16); t(0.095, 0.018, 0, 0.14, 0.006, 0xa8683a); for (const x of [-0.032, 0.032]) { b(0.01, 0.17, 0.01, x, 0.14, 0.022, BRASS); b(0.17, 0.01, 0.01, 0, 0.14 + x, 0.022, BRASS); } },
  l_mogura: ({ b, c, t }) => { c(0.07, 0.03, 0, 0.015, 0, BRASS); c(0.052, 0.05, 0, 0.055, 0, GREEN); c(0.052, 0.05, 0, 0.105, 0, RED); c(0.062, 0.025, 0, 0.142, 0, BRASS); c(0.04, 0.03, 0, 0.17, 0, BRASS, 'y', 10, 0.012); for (const x of [-0.06, 0.06]) c(0.006, 0.12, x, 0.085, 0, DARK); t(0.062, 0.007, 0, 0.155, 0, DARK, 0, 0, 0, PI); },
  l_raicho: ({ c }) => { c(0.08, 0.025, 0, 0.012, 0, DARK); c(0.02, 0.23, 0, 0.14, 0, STEEL); for (let i = 0; i < 3; i++) c(0.078 - i * 0.008, 0.032, 0, 0.065 + i * 0.062, 0, 0x8a4a2a, 'y', 14, 0.03); c(0.016, 0.025, 0, 0.265, 0, STEEL); },
  l_yako: ({ c, t }) => { c(0.09, 0.03, 0, 0.015, 0, BRASS); for (let i = 0; i < 6; i++) { const r = [0.045, 0.068, 0.082, 0.082, 0.068, 0.045][i]; c(r, 0.026, 0, 0.044 + i * 0.033, 0, i % 2 ? 0x7fb8c0 : 0xd0f0e8, 'y', 14); } c(0.05, 0.022, 0, 0.233, 0, BRASS); },
  l_rashin: ({ b, c }) => { b(0.14, 0.03, 0.09, 0, 0.015, 0, DARK); b(0.03, 0.07, 0.03, 0, 0.065, -0.01, BRASS); c(0.095, 0.025, 0, 0.165, 0, BRASS, 'z', 18); c(0.08, 0.004, 0, 0.165, 0.015, WHITE, 'z', 18); b(0.016, 0.07, 0.006, 0.022, 0.192, 0.02, RED, -0.6); b(0.016, 0.07, 0.006, -0.022, 0.138, 0.02, DARK, -0.6); c(0.01, 0.012, 0, 0.165, 0.022, BRASS, 'z'); },
  l_tenbin: ({ c, s, t }) => { c(0.08, 0.03, 0, 0.015, 0, STEEL); c(0.035, 0.05, 0, 0.055, 0, DARK, 'y', 10, 0.055); s(0.08, 0, 0.152, 0, 0x34345a); t(0.082, 0.004, 0, 0.152, 0, 0x8a8ad0, PI / 2 - 0.35); },
  l_shiranui: ({ b, c, s }) => { c(0.08, 0.03, 0, 0.015, 0, DARK); c(0.012, 0.1, 0, 0.078, 0, WOOD); s(0.055, 0, 0.17, 0, WHITE); for (const a of [0, PI / 2]) b(0.18, 0.04, 0.014, 0, 0.17, 0, WHITE, 0, a); c(0.03, 0.014, 0, 0.228, 0, RED); for (let i = 0; i < 6; i++) b(0.009, 0.07, 0.009, Math.sin(i * PI / 3) * 0.052, 0.115, Math.cos(i * PI / 3) * 0.052, i % 2 ? RED : WHITE); },
  l_gento: ({ b, c, t }) => { b(0.18, 0.02, 0.08, 0, 0.01, 0, DARK); c(0.1, 0.045, 0, 0.118, 0, 0x9a7a38, 'z', 20); c(0.082, 0.004, 0, 0.118, 0.025, BRASS, 'z', 20); c(0.018, 0.012, 0, 0.118, 0.03, DARK, 'z'); for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3; c(0.022, 0.006, Math.sin(a) * 0.048, 0.118 + Math.cos(a) * 0.048, 0.028, DARK, 'z'); } b(0.08, 0.006, 0.035, 0.07, 0.023, 0.03, 0x20180f); },
  l_ikari: ({ b, t }) => { b(0.17, 0.035, 0.09, 0, 0.018, 0, WOOD); t(0.07, 0.026, 0, 0.16, 0, 0x8a8378, 0, 0, 0, PI * 2, [1, 1.45]); b(0.024, 0.04, 0.035, 0, 0.044, 0, DARK); b(0.1, 0.024, 0.024, 0, 0.16, 0, 0x8a8378); },
  l_nadare: ({ b, c, s }) => { b(0.17, 0.035, 0.12, 0, 0.018, 0, DARK); c(0.07, 0.04, 0, 0.055, 0, STEEL); c(0.055, 0.08, 0, 0.115, 0, 0xe8961e, 'y', 14); s(0.055, 0, 0.155, 0, 0xf0a42a, true); c(0.018, 0.06, 0, 0.115, 0.045, 0xffe6a0); },
  l_kumabachi: ({ b, c }) => { c(0.06, 0.16, -0.03, 0.08, 0, 0x8a8f86, 'y', 14); c(0.062, 0.015, -0.03, 0.12, 0, DARK, 'y', 14); c(0.064, 0.06, -0.03, 0.19, 0, STEEL, 'y', 14, 0.022); c(0.022, 0.06, -0.005, 0.235, 0, STEEL, 'x', 8, 0.012); b(0.06, 0.13, 0.1, 0.06, 0.068, 0, LEATHER); b(0.012, 0.14, 0.11, 0.096, 0.07, 0, WOOD); b(0.03, 0.03, 0.04, 0.03, 0.03, 0, DARK); },
  l_kodama: ({ b, c }) => { b(0.22, 0.03, 0.09, 0, 0.015, 0, DARK); for (const x of [-0.065, 0.065]) { b(0.018, 0.1, 0.03, x, 0.08, 0, WOOD); } c(0.009, 0.25, 0, 0.135, 0, STEEL, 'x'); c(0.046, 0.045, -0.115, 0.135, 0, 0xa8763c, 'x', 14, 0.03); c(0.018, 0.022, 0.128, 0.135, 0, BRASS, 'x'); },
  l_nowaki: ({ c, s }) => { c(0.07, 0.025, 0, 0.012, 0, DARK); c(0.012, 0.19, 0, 0.115, 0, STEEL); for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3 + 0.35, x = Math.sin(a), z = Math.cos(a); c(0.006, 0.11, x * 0.055, 0.205, z * 0.055, STEEL, 'x', 6, 0.006, a - PI / 2); s(0.036, x * 0.12, 0.205, z * 0.12, 0xb5361f); } c(0.022, 0.03, 0, 0.21, 0, BRASS); },
  l_tobi: ({ b, c, t }) => { b(0.16, 0.025, 0.12, 0, 0.012, 0, WOOD); c(0.016, 0.19, 0, 0.14, 0, STEEL); t(0.03, 0.009, 0, 0.262, 0, STEEL); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.4; t(0.045, 0.01, Math.cos(a) * 0.045, 0.08, -Math.sin(a) * 0.045, 0x9da3a3, 0, a, PI, PI); c(0.007, 0.04, Math.cos(a) * 0.09, 0.095, -Math.sin(a) * 0.09, 0x9da3a3, 'y', 6, 0.001); } },
  l_reiji: ({ b, c, t }) => { b(0.14, 0.025, 0.09, 0, 0.012, 0, DARK); b(0.03, 0.035, 0.03, 0, 0.04, -0.008, BRASS); c(0.09, 0.03, 0, 0.14, 0, BRASS, 'z', 22); c(0.076, 0.004, 0, 0.14, 0.017, WHITE, 'z', 22); b(0.008, 0.055, 0.004, -0.015, 0.162, 0.021, DARK, 0.6); b(0.005, 0.07, 0.004, 0.02, 0.155, 0.022, RED, -0.9); c(0.016, 0.022, 0, 0.238, 0, BRASS); t(0.022, 0.005, 0, 0.268, 0, BRASS); },
  l_gesshoku: ({ b, c, t, s }) => { b(0.15, 0.025, 0.09, 0, 0.012, 0, DARK); c(0.014, 0.08, 0, 0.062, 0, STEEL); s(0.095, 0, 0.1, 0, 0x16141c, true); t(0.096, 0.012, 0, 0.102, 0, STEEL, PI / 2); t(0.048, 0.006, 0, 0.14, 0.072, 0xd8452a, -0.6); },
  // 近接武器（持ち帰っていない時の写し）
  w_onikudaki: ({ b, c }) => { for (const x of [-0.08, 0.06]) b(0.024, 0.08, 0.05, x, 0.04, 0, DARK); c(0.014, 0.3, -0.02, 0.092, 0, 0x4a3a30, 'x'); b(0.07, 0.15, 0.08, 0.15, 0.092, 0, 0x5a5550); b(0.075, 0.03, 0.085, 0.15, 0.092, 0, RED); b(0.07, 0.022, 0.035, -0.14, 0.092, 0, DARK); },
  w_tsurara: ({ b, c }) => { for (const x of [-0.075, 0.07]) b(0.022, 0.09, 0.05, x, 0.045, 0, DARK); b(0.17, 0.028, 0.012, 0.04, 0.102, 0, 0xcfe4f0); c(0.016, 0.06, 0.15, 0.102, 0, 0xcfe4f0, 'x', 4, 0.001, 0, -PI / 2); b(0.014, 0.065, 0.028, -0.052, 0.102, 0, STEEL); c(0.018, 0.09, -0.1, 0.102, 0, 0x1c2a34, 'x'); },
  w_oborozuki: ({ b, c, t }) => { b(0.14, 0.03, 0.08, -0.01, 0.015, 0, DARK); b(0.03, 0.07, 0.04, -0.03, 0.06, 0, DARK); c(0.022, 0.11, -0.03, 0.14, 0, 0x3a3550); t(0.025, 0.008, -0.03, 0.225, 0, STEEL); t(0.07, 0.014, 0.04, 0.085, 0, 0xaeb4c4, 0, 0, -0.1, PI * 0.62); },
};
/** 形の無い（後から足した）ボスの遺品 */
const generic = ({ b, c }) => { b(0.16, 0.1, 0.1, 0, 0.05, 0, DARK); c(0.04, 0.06, 0, 0.13, 0, BRASS); };
/** 伏せた品: 何かにかぶせた布（裾に向かってひだが広がる）。 */
function veil() {
  const g = new THREE.LatheGeometry([[0.14, 0], [0.108, 0.035], [0.088, 0.1], [0.078, 0.158], [0.05, 0.188], [0.001, 0.196]].map(([r, y]) => new THREE.Vector2(r, y)), 28);
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(x, z), fold = 1 + (0.17 * Math.sin(a * 7) + 0.08 * Math.sin(a * 3 + 1)) * Math.max(0, 1 - y / 0.17);
    P.setXYZ(i, x * fold, y, z * fold * 0.72);
  }
  g.computeVertexNormals();
  return g;
}

function tint(geo, hex) {
  const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
/** The drawing tools of one shelf cell (origin: the middle of its floor). */
function pen(K, mat, x0, y0, z0, k) {
  const put = (g, col, x, y, z, rx = 0, ry = 0, rz = 0) => { g.scale(k, k, k); K.put(tint(g, col), mat, x0 + x * k, y0 + y * k, z0 + z * k, rx, ry, rz); };
  return {
    b: (w, h, d, x, y, z, col, rz = 0, ry = 0) => put(new THREE.BoxGeometry(w, h, d), col, x, y, z, 0, ry, rz),
    // ry turns a lying ('x') cylinder round the upright; flip points its narrow end the other way
    c: (r, h, x, y, z, col, axis = 'y', seg = 12, rt = r, ry = 0, flip = 0) => { const g = new THREE.CylinderGeometry(rt, r, h, seg); if (axis === 'x') g.rotateZ(flip || PI / 2); else if (axis === 'z') g.rotateX(PI / 2); put(g, col, x, y, z, 0, ry, 0); },
    s: (r, x, y, z, col, half = false) => put(new THREE.SphereGeometry(r, 14, 10, 0, PI * 2, 0, half ? PI / 2 : PI), col, x, y, z),
    t: (R, r, x, y, z, col, rx = 0, ry = 0, rz = 0, arc = PI * 2, sc = null) => { const g = new THREE.TorusGeometry(R, r, 8, 20, arc); if (sc) g.scale(sc[0], sc[1], 1); put(g, col, x, y, z, rx, ry, rz); },
  };
}

function plateTexture(cols, rows, font) {
  const CW = 256, CH = 56, HH = 64, W = CW * cols.length, Hh = HH + CH * rows;
  const c = document.createElement('canvas'); c.width = W; c.height = Hh;
  const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const fit = (s, x, y, max, size, weight) => { let n = size; do g.font = `${weight} ${n--}px ${font}`; while (n > 12 && g.measureText(s).width > max); g.fillText(s, x, y); };
  cols.forEach((col, i) => {
    const x = i * CW, got = col.bosses.filter((b) => b.kills > 0).length;
    g.fillStyle = '#1d1a12'; g.fillRect(x, 0, CW, HH);
    g.fillStyle = got === col.bosses.length ? '#f0bf5c' : '#d8d4c0';
    fit(MAPS[col.map]?.name || col.map, x + CW / 2, 22, CW - 16, 28, 800);
    g.fillStyle = '#b39a62'; fit(`${got} / ${col.bosses.length}`, x + CW / 2, 49, CW - 16, 22, 700);
    col.bosses.forEach((b, r) => {
      const y = HH + r * CH, k = b.kills;
      g.fillStyle = k ? '#241e10' : '#141310'; g.fillRect(x, y, CW, CH);
      g.strokeStyle = k ? '#d9a441' : '#3c3a32'; g.lineWidth = 3; g.strokeRect(x + 3, y + 3, CW - 6, CH - 6);
      if (k) {
        g.fillStyle = '#f4e4b0'; fit(b.name, x + 96, y + CH / 2 + 2, 166, 34, 800);
        g.fillStyle = '#ffc95a'; fit(`×${k}`, x + 214, y + CH / 2 + 2, 64, 32, 800);
      } else { g.fillStyle = '#77736a'; fit('？？？ 未撃破', x + CW / 2, y + CH / 2 + 2, CW - 24, 28, 700); }
    });
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  /** plane of w×h showing the atlas rectangle at pixel (px, py) */
  const plane = (w, h, px, py, pw, ph) => {
    const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (px + uv.getX(i) * pw) / W, 1 - (py + (1 - uv.getY(i)) * ph) / Hh);
    return geo;
  };
  return { t, header: (i, w, h) => plane(w, h, i * CW, 0, CW, HH), plate: (i, r, w, h) => plane(w, h, i * CW, HH + r * CH, CW, CH) };
}

// 戦利品棚の座標（壁 z = 0、右端は部屋の角まで）
export const SHELF = { x0: 0.12, x1: 3.94, y0: 0.34, y1: 2.28, depth: 0.34 };

/** 戦利品棚に討伐棚を建てる。K は 'trophy' に合わせてある。wall はその場所のグループ（実物の近接武器を掛ける）。 */
export function addBossExhibit(room, K, wall, p, font) {
  const M = room.M, cols = bossShelf(p);
  const rows = Math.max(1, ...cols.map((c) => c.bosses.length));
  const { x0, x1, y0, y1, depth } = SHELF, W = x1 - x0, cw = W / cols.length, rh = (y1 - y0) / rows, cx = x0 + W / 2;
  const FASCIA = 0.105;   // shelf front: carries the name plate
  const atlas = plateTexture(cols, rows, font); room.dynTexs.push(atlas.t);
  const plateMat = new THREE.MeshStandardMaterial({ map: atlas.t, roughness: 0.7, emissive: 0xffffff, emissiveMap: atlas.t, emissiveIntensity: 0.42 });
  const relicMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.45 });
  relicMat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += vColor.rgb * 0.2;'); };   // the case lights: readable in a dim room
  relicMat.customProgramCacheKey = () => 'boss-relic';
  const clothMat = new THREE.MeshStandardMaterial({ color: 0x8d8674, roughness: 1, metalness: 0, emissive: 0x17150f, side: THREE.DoubleSide });
  room.dynMats.push(plateMat, relicMat, clothMat);
  // cabinet: base to the floor, back, uprights, header, lamp
  K.box(M.black, W + 0.06, y0 - FASCIA, depth + 0.04, cx, (y0 - FASCIA) / 2, (depth + 0.04) / 2);
  K.box(M.velvet, W, y1 - y0 + FASCIA + 0.15, 0.02, cx, (y0 - FASCIA + y1 + 0.15) / 2, 0.012);
  for (let i = 0; i <= cols.length; i++) K.box(M.steelD, 0.022, y1 - y0 + FASCIA + 0.15, depth, x0 + i * cw, (y0 - FASCIA + y1 + 0.15) / 2, depth / 2);
  K.box(M.steelD, W, 0.15, 0.03, cx, y1 + 0.075, depth - 0.03);
  K.box(M.steelD, W + 0.06, 0.03, depth + 0.02, cx, y1 + 0.165, depth / 2);
  K.box(M.strip, W - 0.1, 0.018, 0.03, cx, y1 + 0.14, depth + 0.01);
  for (let r = 0; r < rows; r++) {
    const floor = y0 + (rows - 1 - r) * rh;
    K.box(M.steelD, W, FASCIA, depth, cx, floor - FASCIA / 2, depth / 2);
    K.box(M.brass, W, 0.006, 0.012, cx, floor - 0.003, depth + 0.004);
  }
  const owned = new Set(p.melee?.owned || []);
  const k = Math.min(1.12, (rh - FASCIA - 0.012) / 0.285, (cw - 0.05) / 0.34);
  cols.forEach((col, i) => {
    const x = x0 + (i + 0.5) * cw;
    K.put(atlas.header(i, cw - 0.04, (cw - 0.04) / 4), plateMat, x, y1 + 0.075, depth - 0.012);
    col.bosses.forEach((b, r) => {
      const floor = y0 + (rows - 1 - r) * rh, id = TROPHY_OF[b.id] || `l_${b.id}`;
      K.put(atlas.plate(i, r, cw - 0.04, FASCIA - 0.012), plateMat, x, floor - FASCIA / 2 - 0.003, depth + 0.002);
      const t = pen(K, relicMat, x, floor, depth * 0.62, k);
      if (!b.kills) K.put(veil().scale(k, k, k), clothMat, x, floor, depth * 0.6);
      else if (ITEMS[id]?.type === 'melee' && owned.has(id)) {   // the real thing on a stand, with the player's finish
        const feet = [-0.09, 0.07].map((dx) => [x + dx, x + dx + 0.022]);
        const hold = room.showWeapon(wall, { id, skin: p.melee?.skins?.[id] || undefined }, x, floor + 0.135, depth * 0.62, cw - 0.12, 2, feet);
        // the two feet reach exactly up to the underside of the model
        if (hold) feet.forEach(([a, z], n) => { const u = hold.userData.rest[n], h = (u ? u.y : floor + 0.135) - floor; K.box(M.steelD, 0.022, h, 0.05, (a + z) / 2, floor + h / 2, depth * 0.62); });
      } else (SHAPES[id] || generic)(t);
    });
  });
}
