// ============================================================
// GREYZONE — 霧ヶ崎旧市街 / KIRIGASAKI OLD TOWN (third map).
// A tight, vertical old-town district built over an abandoned subway station.
//  • Street level (y 0): station plaza, a main avenue over the tracks, narrow streets and alleys,
//    multi-storey buildings (mixed-use block, hotel 4F + roof, apartments, open parking decks…).
//  • Underground (y −5 / track bed −5.5): ticket hall, staff rooms, two side platforms with an
//    abandoned train, west tunnel (street collapse crater + cave-in), east tunnel with the
//    substation room and a ventilation shaft.
//  • Connections: three station stairways (plaza, avenue south side, market lane), the hotel link
//    corridor with a stair into the hotel lobby, a service stair inside the maintenance office,
//    the crater ramp in the west and a rubble mound under a collapsed piece of the avenue.
//  • Files: this one = shared constants, ground, the underground, runtime and map data;
//    metro-town.js = everything at street level; metro-props.js = prop / building kit;
//    metro-kit.js = materials, decal atlas, merged + instanced helper meshes.
// Bots: the regular NavGrid is one ground layer (street). The underground gets its own NavGrid
// (built here from the same physics, shifted down to platform level) and its bots path on it
// through a manager proxy (Object.create(game.bots) with a different `nav`), so they never try to
// walk the street layout below ground. Upper floors / roofs use guard posts (src/guard-posts.js).
// Built with the same World helper API as the other maps (B / C / wall / stairs / lootAt ...).
// ============================================================
import { weatherSurface } from '../surface-fx.js';
import * as THREE from 'three';
import { createNoise2D, mulberry32 } from '../noise.js';
import { canvasTexture, clamp, damp, lerp, rand, shuffle } from '../utils.js';
import { registerSurface } from '../surfaces.js';   // PBR texture sets (medium/high quality)
import { ITEMS, LOOT_TABLES } from '../items.js';
import { addLockedRoom } from '../doors.js';
import { deriveSafeTable } from '../keys.js';
import { NavGrid } from '../physics.js';
import { Bot } from '../bots.js';
import { POSTS } from '../guard-posts.js';
import { townModels } from './town-models.js';
import { makeKit, FH, D, rectMinus, spans } from './metro-props.js';
import { buildTown } from './metro-town.js';

export const M_HALF = 90;
export const UG = -5.0;        // platform / concourse floor
export const TR = -5.5;        // track bed
export const CEIL = -0.5;      // underside of the street slab
const PI = Math.PI;
const LINE = '#2a8a6a';        // 環状線 line colour

const R = (x0, z0, x1, z1) => ({ x0, z0, x1, z1 });
export const inR = (r, x, z) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;

// ---- underground footprint
export const UGR = {
  PH: R(-40, -10, 40, 10),      // platform hall
  TW: R(-88, -4, -40, 4),       // west tunnel
  TE: R(40, -4, 88, 4),         // east tunnel
  TH: R(-24, -26, 24, -10),     // ticket hall
  WR: R(-40, -24, -24, -10),    // staff rooms
  MR: R(64, -20, 82, -4),       // substation room
  SA: R(-2, -34, 2, -26),       // north stairway
  SB: R(16, 10, 20, 18),        // south stairway
  SC: R(78, -28, 82, -20),      // service stair (maintenance office)
  AL: R(-80, -8, -74, -4),      // tunnel niche (hidden stash)
  SD: R(-32, 10, -28, 18),      // south-west stairway (market lane)
  HC: R(24, -26, 36, -22),      // link corridor ticket hall → hotel
  SH: R(32, -34, 36, -26),      // stair up into the hotel lobby
};
const TRACK = [R(-40, -4, 40, 4), UGR.TW, UGR.TE, UGR.AL];
export const RAMP = R(-66, -24, -56, -4);          // crater ramp (street z −24 → track bed z −4)
export const CRATER = R(-66, -24, -56, 4);         // open to the sky
export const COLLAPSE = R(28, -8, 36, -2);         // collapsed piece of the avenue (rubble mound)
const UG_LIST = Object.values(UGR);

/** Ground height for this map (registered with terrain.js). */
export function metroHeight(x, z) {
  if (inR(RAMP, x, z)) return TR * clamp((z - RAMP.z0) / (RAMP.z1 - RAMP.z0), 0, 1);
  for (const r of TRACK) if (inR(r, x, z)) return TR;
  for (const r of UG_LIST) if (inR(r, x, z)) return UG;
  return 0;
}
/** Is (x, z, y) in the underground part (y below the street slab)? */
export const isUnderground = (x, z, y) => y < -1.2 && metroHeight(x, z) < -1;

// ------------------------------------------------------------ keys for the locked rooms
// Card ladder of this map (low → high): kc_met_sig 緑 (地下 信号制御室) → kc_met_ops 橙 (保線区事務所2階 指令室)
// → kc_met_suite 金 (ホテル4階 特別室). `map` = the map a key belongs to: full drop rate here, 1/3 on other maps (high-rate.js).
const MET_KEYS = {
  key_met_pawn: {
    name: '質屋「丸八」金庫室の鍵', short: '質屋', type: 'key', map: 'metro', w: 1, h: 1, uses: 150, price: 58000, buyMul: 2.4,
    opens: 'met_pawn', opensName: '質屋 金庫室', area: '霧ヶ崎旧市街', color: '#b0884a',
    desc: '霧ヶ崎旧市街・駅北の長屋にある質屋の金庫室の鍵。質流れの貴金属と金庫が残っているという。',
  },
  kc_met_sig: {
    name: '信号制御室カード〈緑〉', short: '緑カード', type: 'key', card: true, map: 'metro', tier: 1, w: 1, h: 1, uses: 160, price: 168000, buyMul: 2.2,
    opens: 'met_signal', opensName: '地下駅 信号制御室', area: '霧ヶ崎旧市街', color: '#3a9a5a',
    desc: '霧ヶ崎駅の地下職員区画にある信号制御室の認証カード。制御盤の部品と職員の私物が手付かずのまま眠る。',
  },
  kc_met_ops: {
    name: '保線指令室カード〈橙〉', short: '橙カード', type: 'key', card: true, map: 'metro', tier: 2, w: 1, h: 1, uses: 120, price: 820000, buyMul: 2.2,
    opens: 'met_ops', opensName: '保線区事務所2階 指令室', area: '霧ヶ崎旧市街', color: '#d8782a',
    desc: '霧ヶ崎旧市街・大通り東の保線区事務所2階にある指令室の認証カード。封鎖の日に運び込まれた金庫と警備の装備が置き去りになっている。',
  },
  kc_met_suite: {
    name: 'ホテル特別室カード〈金〉', short: '金カード', type: 'key', card: true, map: 'metro', tier: 3, w: 1, h: 1, uses: 100, price: 2700000, noTrade: true, buyMul: 2.2,
    opens: 'met_suite', opensName: 'ホテル霧ヶ崎4階 特別室', area: '霧ヶ崎旧市街', color: '#c9a23a',
    desc: 'ホテル霧ヶ崎の最上階・特別室を開く最上級カード。闇市の「夜鷹」で買える。逃げ遅れた資産家が持ち込んだ最高機密金庫が二基、封を切られぬまま残る。',
  },
};
const MET_KEY_DROPS = {
  jacket: [['key_met_pawn', 0.3]],
  filing: [['key_met_pawn', 0.45], ['kc_met_sig', 0.06], ['kc_met_ops', 0.04]],
  safe: [['kc_met_sig', 0.22], ['kc_met_ops', 0.16], ['kc_met_suite', 0.05]],
  computer: [['kc_met_sig', 0.07], ['kc_met_ops', 0.05], ['kc_met_suite', 0.025]],
  toolbox: [['kc_met_sig', 0.03], ['kc_met_ops', 0.012]],
};
for (const [id, d] of Object.entries(MET_KEYS)) if (!ITEMS[id]) ITEMS[id] = d;
// safes of the locked rooms: 高級金庫 with this map's cards — the lower room can hold the next card up
deriveSafeTable('lk_met_safe1', { cards: [['kc_met_ops', 0.3], ['kc_met_suite', 0.05]] });   // 信号制御室 / 質屋 金庫室
deriveSafeTable('lk_met_safe2', { cards: [['kc_met_suite', 0.18], ['kc_met_ops', 0.1]] });   // 保線指令室
for (const [table, list] of Object.entries(MET_KEY_DROPS)) {
  const t = LOOT_TABLES[table];
  if (t) for (const e of list) if (!t.items.some((x) => x[0] === e[0])) t.items.push(e);
}

// ------------------------------------------------------------ materials (created once, shared by rebuilds)
let MATS = null;
function mats(w) {
  if (!MATS) {
    const tile = canvasTexture(256, (c, W, H) => {
      c.fillStyle = '#8c877a'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '50,48,44' : '255,250,240'},${Math.random() * 0.08})`; c.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 6, 2 + Math.random() * 6); }
      for (let i = 0; i < 8; i++) { c.fillStyle = `rgba(70,60,40,${Math.random() * 0.16})`; c.beginPath(); c.arc(Math.random() * W, Math.random() * H, 10 + Math.random() * 34, 0, 7); c.fill(); }
      c.strokeStyle = 'rgba(60,58,52,0.5)'; c.lineWidth = 2;
      for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo((i * W) / 8, 0); c.lineTo((i * W) / 8, H); c.stroke(); c.beginPath(); c.moveTo(0, (i * H) / 8); c.lineTo(W, (i * H) / 8); c.stroke(); }
    });
    const wtile = canvasTexture(256, (c, W, H) => {   // glazed wall tiles (station)
      c.fillStyle = '#7f847c'; c.fillRect(0, 0, W, H);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = 128 + Math.random() * 30; c.fillStyle = `rgb(${v - 6},${v},${v - 4})`; c.fillRect(x * 16 + 1, y * 16 + 1, 14, 14); }
      for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(80,70,50,${Math.random() * 0.25})`; c.fillRect(Math.random() * W, Math.random() * H * 0.4 + H * 0.6, 3 + Math.random() * 16, 4 + Math.random() * 60); }
    });
    MATS = {
      tile: new THREE.MeshStandardMaterial({ map: tile, roughness: 0.6 }),
      wtile: new THREE.MeshStandardMaterial({ map: wtile, roughness: 0.35, vertexColors: true }),
      lampOn: new THREE.MeshStandardMaterial({ color: '#e8efe8', emissive: new THREE.Color('#dff6ff'), emissiveIntensity: 1.4, roughness: 0.4 }),
      lampFlk: new THREE.MeshStandardMaterial({ color: '#e8efe8', emissive: new THREE.Color('#dff6ff'), emissiveIntensity: 2.2, roughness: 0.4 }),
      lampOff: new THREE.MeshStandardMaterial({ color: '#9fa49c', emissive: new THREE.Color('#fff2d8'), emissiveIntensity: 0.04, roughness: 0.4 }),
      lampRed: new THREE.MeshStandardMaterial({ color: '#3a1010', emissive: new THREE.Color('#ff3018'), emissiveIntensity: 1.6 }),
      ground: new THREE.MeshStandardMaterial({ vertexColors: true, map: w.M.asphalt.map, roughness: 0.95 }),
      ramp: new THREE.MeshStandardMaterial({ color: '#6f6a62', roughness: 1 }),
      carpet: new THREE.MeshStandardMaterial({ color: '#4a1c22', roughness: 1, envMapIntensity: 0.15 }),   // the suite's carpet: no shine
      rubble: new THREE.MeshStandardMaterial({ color: '#77746c', roughness: 1, flatShading: true }),
      rail: new THREE.MeshStandardMaterial({ color: '#8a8580', roughness: 0.35, metalness: 0.85 }),
    };
    registerSurface(MATS.tile, 'tile_station', { tint: 1.1 });
    registerSurface(MATS.wtile, 'wall_tile', { tint: 0.65 });   // glazed tiles, tinted by vertex colours
    registerSurface(MATS.ground, 'asphalt', { uvm: 6, tint: 0.95 });   // shares the asphalt map (ground UVs x / 6)
    weatherSurface(MATS.tile, 'floor'); weatherSurface(MATS.wtile, 'wtile'); weatherSurface(MATS.ground, 'asphalt');
  }
  Object.assign(w.M, { mtile: MATS.tile, mwtile: MATS.wtile, mlampOn: MATS.lampOn, mlampFlk: MATS.lampFlk, mlampOff: MATS.lampOff, mlampRed: MATS.lampRed, mcarpet: MATS.carpet, mground: MATS.ground, mrail: MATS.rail });
  return MATS;
}

// ------------------------------------------------------------ rubble (visual stones)
function rubble(w, pts, M) {
  if (!pts.length) return;
  const geo = new THREE.DodecahedronGeometry(1, 0);
  const inst = new THREE.InstancedMesh(geo, M.rubble, pts.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), e = new THREE.Euler();
  const Rn = mulberry32(777);
  pts.forEach(([x, y, z, sc], i) => {
    e.set(Rn() * 6, Rn() * 6, Rn() * 6); q.setFromEuler(e);
    s.set(sc * (0.8 + Rn() * 0.6), sc * (0.5 + Rn() * 0.4), sc * (0.8 + Rn() * 0.6)); v.set(x, y, z);
    m.compose(v, q, s); inst.setMatrixAt(i, m);
    inst.setColorAt(i, new THREE.Color().setHSL(0.1, 0.05 + Rn() * 0.05, 0.3 + Rn() * 0.16));
  });
  inst.castShadow = inst.receiveShadow = true;
  w.objects.add(inst);
}

// ============================================================ build
/** Build the whole map into World `w` (called from the World constructor). */
export function buildMetro(w) {
  const M = mats(w);
  const rt = new MetroRuntime(w, M);
  const K = townModels(w, makeKit(w, rt));
  w.half = M_HALF;
  w.rt = rt;
  w.sunOver = { day: { sunDir: [0.26, 0.50, -0.82], skySun: [0.26, 0.24, -0.82] } };      // down the northern alley
  w.skyOver = { night: { top: '#04070e', horizon: '#283853', fog: '#151e2d', bg: '#151e2d', clearHorizon: '#2c3e5c', clearFog: '#18222f', hemi: 0.72 } };
  w.mapView = MAP_VIEW;
  rt.ensurePool();
  rt.navMasks = [UGR.SA, UGR.SB, UGR.SC, UGR.SD, UGR.SH, CRATER, COLLAPSE].map((r) => ({ x0: r.x0 - 0.6, z0: r.z0 - 0.6, x1: r.x1 + 0.6, z1: r.z1 + 0.6 }));
  const rocks = [];
  // standing water: streets and squares (not over the crater, the hole in the avenue or the stairs), and the station, where it has dripped for eleven years
  const Y = { y: 0.007 };   // (terrainH answers with the station below)
  w.damp = { haze: 1.15, near: 22, areas: [
    [-90, -6.4, -67.5, 6.4, 0.52, Y], [-54.5, -6.4, 27, 6.4, 0.55, Y], [37, -6.4, 90, 6.4, 0.54, Y], [28, -1.2, 36, 6.4, 0.5, { ...Y, edge: 0.8 }],
    [-54, 10, -48, 90, 0.52, Y], [-54, -90, -48, -10, 0.52, Y], [50, 10, 56, 90, 0.52, Y], [50, -90, 56, -10, 0.52, Y], [-47, -72, 49, -66, 0.52, Y], [-47, 50, 49, 56, 0.52, Y], [-24, -30, -8, -11, 0.48, Y], [-25.9, -89, -14.3, -72.4, 0.70, { ...Y, edge: 1.0 }], [-27, 6.6, -8, 10.8, 0.50, { ...Y, edge: 0.7 }], [24.6, -49.0, 46, -48.15, 0.20, { y: 0.024, edge: [1.5, 0.45, 1.5, 0.05], dark: 0.8, flow: [1, -48.3, 0.75, 1.5], keep: 0.6 }], [33.3, -50.55, 36.0, -49.05, 0.26, { y: 0.024, pool: 1.3, dark: 0.9, shine: 0.5, keep: 0.5 }], [38.3, -50.9, 40.0, -49.7, 0.20, { y: 0.024, pool: 1.4, dark: 0.9, shine: 0.5, keep: 0.4 }], [0.4, -47.7, 24, -43.6, 0.56, { ...Y, edge: [0.8, 0.2, 0.8, 1.4] }], [-29.7, -42, -21, -30, 0.56, { ...Y, edge: [0.2, 1.2, 1.6, 1.2] }], [44.5, 76, 50, 90, 0.54, { ...Y, edge: 1.2 }],
    [-39.8, -9.8, 39.8, -4.05, 0.47, { y: UG + 0.012, in: 1, edge: 0.5 }], [-39.8, 4.05, 39.8, 9.8, 0.50, { y: UG + 0.012, in: 1, edge: 0.5 }], [-40, -1.5, 40, 1.5, 0.66, { y: TR + 0.012, in: 1, edge: 0.5, shine: 0.9 }],
    [-23.8, -25.8, 23.8, -10.3, 0.44, { y: UG + 0.012, in: 1, edge: 0.6 }], [-55, -3.8, -40, 3.8, 0.70, { y: TR + 0.012, in: 1, edge: 0.4 }], [-88, -3.8, -67, 3.8, 0.66, { y: TR + 0.012, in: 1, edge: 0.4 }], [40, -3.8, 88, 3.8, 0.62, { y: TR + 0.012, in: 1, edge: 0.4 }]],
  rooms: [[-40, -5.5, -10, 0, -0.5, 10, -20, -3.3, 6.5], [0, -5.5, -10, 40, -0.5, 10, 18, -3.3, 6.5], [-24, -5, -26, 24, -0.5, -10, 0, -3.3, -17]] };

  ground(w, K, M);
  underground(w, K, M, rt, rocks);
  buildTown(w, K, rocks);
  rubble(w, rocks, M);
  K.g.finish();

  w.extracts = [
    { name: '北の路地', x: -20, z: -88.5, r: 3 },
    { name: '大通り東の封鎖線', x: 88.5, z: 0, r: 3.5 },
    { name: '南の商店街出口', x: -44, z: 88.5, r: 3 },
    { name: '西の墓地裏', x: -88.5, z: -36, r: 3 },
    { name: '東トンネル換気坑', x: 85, z: 0, y: TR, r: 2.6, noLamp: true, under: true },
    { name: '西トンネル崩落部の隙間', x: -85, z: 1.5, y: TR, r: 2.4, noLamp: true, under: true },
  ];
  const SP = [
    ['北西の墓地', -80, -36], ['北の路地裏', 4, -84], ['北東の立体駐車場裏', 76, -69], ['東の大通り', 84, 6],
    ['南東の倉庫裏', 84, 48], ['南の住宅街', 6, 84], ['南西の銭湯裏', -80, 48], ['西の大通り', -84, 10],
    ['崩落孔の北', -62, -30], ['北の駐車場前', 52, -76],
  ];
  w.playerSpawns = SP.map(([name, x, z]) => ({ name, x, z, yaw: Math.atan2(x, z) }));
  w.pois.push(
    // street level
    { x: 0, z: -20 }, { x: -14, z: -38 }, { x: 16, z: -38 }, { x: -20, z: 0 }, { x: 20, z: 0 }, { x: 46, z: 0 }, { x: -40, z: 0 },
    { x: -51, z: -40 }, { x: -51, z: 30 }, { x: 53, z: -50 }, { x: 53, z: 30 }, { x: 0, z: -69 }, { x: -40, z: -69 }, { x: 40, z: -69 },
    { x: 0, z: 53 }, { x: -40, z: 53 }, { x: 40, z: 53 }, { x: 38, z: -37 }, { x: -12, z: -54 }, { x: 12, z: -55 }, { x: -38, z: -50 },
    { x: 74, z: -26 }, { x: 74, z: -52 }, { x: 72, z: 27 }, { x: -29, z: 32 }, { x: -74, z: 30 }, { x: -77, z: -55 }, { x: -78, z: -18 },
    { x: 41, z: 28 }, { x: -4, z: 33 }, { x: -36, z: -36 },
    // alleys / lanes added with the remake
    { x: 37, z: -50 }, { x: 38, z: -22 }, { x: -30, z: 17.5 }, { x: 4.5, z: 36 }, { x: -12.5, z: 36 }, { x: 0.5, z: 18.5 }, { x: 26, z: 22 },
  );
  // hotel lobby guards
  w.botSpawns.push({ x: 39, z: -36, kind: 'guard' });
  // underground patrol points (own nav grid, see MetroRuntime.start)
  rt.ugPois = [
    { x: -14, z: -20 }, { x: 14, z: -20 }, { x: 0, z: -14 }, { x: -30, z: -7 }, { x: -10, z: -7 }, { x: 10, z: -7 }, { x: 30, z: -7 },
    { x: -22, z: 7 }, { x: 0, z: 7 }, { x: 24, z: 7 }, { x: -52, z: 0 }, { x: -74, z: 0 }, { x: 52, z: 0 }, { x: 70, z: 0 },
    { x: 73, z: -12 }, { x: -27, z: -17 }, { x: -35, z: -13 }, { x: 8, z: -2 }, { x: -20, z: 2 }, { x: 29, z: -24 },
  ];
}

// ------------------------------------------------------------ ground (holes over the underground) + backdrop
function ground(w, K, M) {
  const G = K.g;
  const E = M_HALF + 24, S = 2, n = (E * 2) / S;
  const nz = createNoise2D(919);
  const pos = [], col = [], uv = [], nor = [], idx = [];
  const c = new THREE.Color(), cA = new THREE.Color('#5d5c58'), cB = new THREE.Color('#4a4842'), cC = new THREE.Color('#6d685e');
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = -E + i * S, z = -E + j * S;
    pos.push(x, 0, z); nor.push(0, 1, 0); uv.push(x / 6, -z / 6);
    c.copy(cA).lerp(cB, clamp(nz(x * 0.05, z * 0.05) * 0.8 + 0.3, 0, 1)).lerp(cC, clamp(nz(x * 0.17 + 30, z * 0.17) * 0.6, 0, 0.5));
    const k = w.props.on ? 6.4 : 2.1; col.push(c.r * k, c.g * k, c.b * k);   // the asphalt photo is dark itself; this only varies it
  }
  const holes = [...UG_LIST, RAMP, CRATER];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const cx = -E + (i + 0.5) * S, cz = -E + (j + 0.5) * S;
    if (holes.some((h) => inR(h, cx, cz))) continue;
    const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, e = d + 1;
    idx.push(a, d, b, b, d, e);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const g = new THREE.Mesh(geo, M.ground);
  g.receiveShadow = true;
  w.objects.add(g);
  // crater ramp surface: broken, lumpy asphalt sliding down to the track bed (collision = metroHeight)
  {
    const { x0, x1, z0, z1 } = RAMP, nx = 5, nzz = 12, Rn = mulberry32(606);
    const hgt = [];
    for (let j = 0; j <= nzz; j++) { hgt.push([]); for (let i = 0; i <= nx; i++) hgt[j].push((i === 0 || i === nx || j === 0 || j === nzz ? 0 : (Rn() - 0.5) * 0.16)); }
    const P = (i, j) => { const t = j / nzz; return [x0 + ((x1 - x0) * i) / nx, TR * t + hgt[j][i], z0 + (z1 - z0) * t]; };
    for (let j = 0; j < nzz; j++) for (let i = 0; i < nx; i++) G.slope(P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j), ['#5a5852', '#63605a', '#55534e', '#6a665e'][Math.floor(Rn() * 4)]);
  }
  // floors underground (visual)
  for (const r of [UGR.TH, UGR.WR, UGR.MR, UGR.SA, UGR.SB, UGR.SC, UGR.SD, UGR.SH, UGR.HC]) w.B(r.x0, UG - 0.1, r.z0, r.x1, UG, r.z1, 'mtile', { collide: false });
  for (const r of TRACK) w.B(r.x0, TR - 0.1, r.z0, r.x1, TR, r.z1, 'concreteDark', { collide: false, uvs: 0.4, color: '#8a8478' });
}

// ------------------------------------------------------------ underground (station + tunnels)
function underground(w, K, M, rt, rocks) {
  const G = K.g, NC = { collide: false };
  const H = UG, wh = CEIL - TR;      // walls run from the track bed to the slab
  const Rn = mulberry32(5150);
  const uw = (axis, fixed, a0, a1, ops = [], mat = 'mwtile', y0 = TR, h = wh, o = {}) => w.wall(axis, fixed, a0, a1, y0, h, 0.4, mat, ops, o);
  const full = (at, wd) => ({ at, w: wd, y0: 0, y1: wh - 0.05 });
  const dr = (at, wd = 2.0) => ({ at, w: wd, y0: 0.5, y1: 0.5 + 2.25, door: true });   // door on the platform level (wall starts at the track bed)
  const hi = (at, wd) => ({ at, w: wd, y0: 0.5, y1: wh - 0.05 });
  const TUN = { color: '#9a988e' };
  // ---- the street slab (lid), minus the open holes; its top is the street surface
  const lid = [UGR.PH, UGR.TW, UGR.TE, UGR.TH, UGR.WR, UGR.MR, UGR.AL, UGR.HC];
  const holes = [UGR.SA, UGR.SB, UGR.SC, UGR.SD, UGR.SH, CRATER, COLLAPSE];
  for (const r of lid) for (const q of rectMinus(r, holes)) {
    w.B(q.x0, CEIL, q.z0, q.x1, -0.05, q.z1, 'concreteDark', { uvs: 0.2 });
    w.B(q.x0, -0.05, q.z0, q.x1, 0, q.z1, 'mground', { uvs: 1 / 6, color: w.props.on ? [0.61, 0.59, 0.54] : '#7c7a73' });   // the same grey as ground(): no edge in the avenue where the station begins
  }
  /** Coloured line band + dark skirting along a tiled wall face (z = face plane, looking `side`). */
  const band = (side, fixed, a0, a1, gaps = [], y = H) => {
    for (const [a, b] of spans(a0, a1, gaps)) {
      K.fb(side, fixed, a, b, y + 1.0, y + 1.16, 0, 0.012, 'paint', { collide: false, color: LINE });
      K.fb(side, fixed, a, b, y + 1.2, y + 1.24, 0, 0.012, 'paint', { collide: false, color: '#e8e8e0' });
      K.fb(side, fixed, a, b, y, y + 0.16, 0, 0.02, 'paint', { collide: false, color: '#2e3234' });
    }
  };
  /** Framed poster / board on a wall, optionally back-lit. */
  const board = (name, side, fixed, a, y, wd, glow = 0) => {
    const h = wd / (G.A.uv[name]?.asp || 1);
    K.fb(side, fixed, a - wd / 2 - 0.05, a + wd / 2 + 0.05, y - h / 2 - 0.05, y + h / 2 + 0.05, 0, 0.05, 'paint', { collide: false, color: '#2c3032' });
    K.fd(name, side, fixed, a, y, wd, h, { out: 0.05, glow });
  };
  /** Sign hanging from the slab across a platform / hall (readable from both sides). */
  const hang = (name, x, z, axis, wd, glow = 0, y = H + 2.75) => {
    const h = wd / (G.A.uv[name]?.asp || 5);
    if (axis === 'z') { w.B(x - 0.05, y - h / 2 - 0.04, z - wd / 2 - 0.04, x + 0.05, y + h / 2 + 0.04, z + wd / 2 + 0.04, 'paint', { collide: false, color: '#22262a' }); for (const dz of [-wd / 2 + 0.2, wd / 2 - 0.2]) w.B(x - 0.02, y + h / 2, z + dz - 0.02, x + 0.02, CEIL, z + dz + 0.02, 'metal', NC); }
    else { w.B(x - wd / 2 - 0.04, y - h / 2 - 0.04, z - 0.05, x + wd / 2 + 0.04, y + h / 2 + 0.04, z + 0.05, 'paint', { collide: false, color: '#22262a' }); for (const dx of [-wd / 2 + 0.2, wd / 2 - 0.2]) w.B(x + dx - 0.02, y + h / 2, z - 0.02, x + dx + 0.02, CEIL, z + 0.02, 'metal', NC); }
    G.dec2(name, x, y, z, axis === 'z' ? 'z' : 'x', wd, h, 0.1, glow ? { glow } : {});
  };
  /** Row of platform seats (step-over height, so not a nav obstacle). */
  const seats = (x, z, n, back) => w.look('stnseat', () => {
    for (let i = 0; i < n; i++) { const sx = x + (i - (n - 1) / 2) * 0.56; w.C(sx, H + 0.34, z, 0.5, 0.1, 0.5, 'paint', { collide: false, color: i % 2 ? '#2a6a8a' : '#d8a020' }); w.B(sx - 0.25, H + 0.44, z + back * 0.2, sx + 0.25, H + 0.86, z + back * 0.26, 'paint', { collide: false, color: i % 2 ? '#2a6a8a' : '#d8a020' }); }
    w.C(x, H, z, n * 0.56, 0.44, 0.52, 'metal', { visible: false, noNav: true });
    w.C(x, H + 0.26, z, n * 0.56, 0.06, 0.1, 'metal', NC); for (const dx of [-n * 0.25, n * 0.25]) w.C(x + dx, H, z, 0.08, 0.28, 0.4, 'metal', NC);
  }, (put) => { for (let i = 0; i < n / 2; i++) put('stnseat', x + (i - (n / 2 - 1) / 2) * 1.12, H, z, back < 0 ? 0 : PI, { tint: i % 2 ? '#7aa0b4' : '#d8b060' }); });

  // ---- platform hall
  const P = UGR.PH;
  const nGaps = [[-35.5, -33.5], [-28.5, -26.5], [-18, -10], [10, 18]], sGaps = [[-32, -28], [16, 20]];
  uw('x', P.z0, P.x0 - 0.2, -24, [dr(-34.5), dr(-27.5)]);
  uw('x', P.z0, -24, 24, [hi(-14, 8), hi(14, 8)]);
  uw('x', P.z0, 24, P.x1 + 0.2);
  uw('x', P.z1, P.x0 - 0.2, P.x1 + 0.2, [hi(-30, 4), hi(18, 4)]);
  uw('z', P.x0, P.z0, P.z1, [full(0, 8)]);
  uw('z', P.x1, P.z0, P.z1, [full(0, 8)]);
  band('s', P.z0 + 0.2, P.x0, P.x1, nGaps); band('n', P.z1 - 0.2, P.x0, P.x1, sGaps);
  // platforms (top at UG): edge nosing, white line, tactile strip
  for (const [z0, z1, s] of [[-10, -4, 1], [4, 10, -1]]) {
    const edge = s > 0 ? z1 : z0;
    w.B(P.x0, TR, z0, P.x1, H, z1, 'mtile', { uvs: 0.25 });
    w.B(P.x0, H - 0.14, edge - s * 0.04, P.x1, H + 0.004, edge + s * 0.03, 'concrete', { collide: false, color: '#c8c4b8' });
    w.B(P.x0, H, edge - s * 0.34, P.x1, H + 0.006, edge - s * 0.22, 'paint', { collide: false, color: '#e4e2d8' });
    for (let x = P.x0 + 0.6; x < P.x1; x += 1.2) G.dec('st_tact', x, H + 0.002, edge - s * 0.72, 'u', 1.2, 0.4, { off: 0.005 });
    w.B(P.x0, TR, edge - s * 0.02, P.x1, H - 0.14, edge + s * 0.02, 'paint', { collide: false, color: '#3a3a36' });   // dark recess under the nosing
  }
  for (let x = -34; x <= 34; x += 8) for (const z of [-7, 7]) {
    if (x === 30 && z === -7) continue;   // knocked down by the collapse
    w.C(x, H, z, 0.7, CEIL - H, 0.7, 'mwtile', { color: '#b9c4bc' });
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) w.C(x + dx * 0.34, H + 0.18, z + dz * 0.34, 0.05, 1.5, 0.05, 'metal', { collide: false, color: '#8c9290' });   // corner guards
    w.C(x, CEIL - 0.42, z, 0.78, 0.12, 0.78, 'concrete', NC);
    w.C(x, H, z, 0.76, 0.18, 0.76, 'paint', { collide: false, color: '#2e3234' });
    w.C(x, H + 1.0, z, 0.73, 0.16, 0.73, 'paint', { collide: false, color: LINE });
    w.C(x, CEIL - 0.3, z, 0.9, 0.3, 0.9, 'concrete', NC);
  }
  // ceiling: beams, cable trays, conductor rails over the tracks
  for (let x = -38; x <= 38; x += 8) w.B(x - 0.25, CEIL - 0.4, P.z0 + 0.2, x + 0.25, CEIL, P.z1 - 0.2, 'concrete', { noNav: true, color: '#8a8880' });
  for (const z of [-8.9, 8.9]) { w.B(P.x0, CEIL - 0.72, z - 0.22, P.x1, CEIL - 0.66, z + 0.22, 'metal', NC); for (const dz of [-0.12, 0.02, 0.13]) w.B(P.x0, CEIL - 0.66, z + dz - 0.035, P.x1, CEIL - 0.59, z + dz + 0.035, 'paint', { collide: false, color: dz > 0.1 ? '#8a3a2a' : '#1a1a1c' }); for (let x = -38; x <= 38; x += 4) w.B(x - 0.02, CEIL - 0.72, z - 0.22, x + 0.02, CEIL, z - 0.2, 'metal', NC); }
  for (const z of [-2, 2]) { w.B(-88, CEIL - 0.34, z - 0.06, 88, CEIL - 0.26, z + 0.06, 'rust', NC); for (let x = -86; x <= 86; x += 6) if (!inR(CRATER, x, z) && !inR(COLLAPSE, x, z)) w.B(x - 0.04, CEIL - 0.26, z - 0.04, x + 0.04, CEIL, z + 0.04, 'metal', NC); }
  // track details (ballast, rails, sleepers)
  const railsAt = (x0, x1, zc) => {
    w.B(x0, TR, zc - 1.5, x1, TR + 0.05, zc + 1.5, 'concreteDark', { collide: false, color: '#6a645a', uvs: 0.6 });
    for (const dz of [-0.72, 0.72]) w.B(x0, TR + 0.05, zc + dz - 0.04, x1, TR + 0.19, zc + dz + 0.04, 'mrail', NC);
    for (let x = x0 + 0.3; x < x1; x += 1.3) w.B(x, TR + 0.03, zc - 1.25, x + 0.24, TR + 0.09, zc + 1.25, 'wood', { collide: false, color: '#6a5a4a' });
  };
  railsAt(-88, 88, -2); railsAt(-88, 88, 2);
  // lamps (platforms + tunnels)
  let li = 0;
  for (let x = -36; x <= 36; x += 6) for (const z of [-7, 7]) { if (inR(COLLAPSE, x, z)) continue; const k = (li++ * 7) % 11; K.lamp(x, CEIL - 0.42, z, false, k === 3 ? 'flk' : k === 5 || k === 8 || k === 1 ? 'off' : 'on', 0.42); }
  // tunnels: lit the whole way at both ends (dead and red tubes left one side black and the other red — nobody could see in there)
  for (let x = -84; x < -40; x += 8) K.lamp(x, CEIL, 0, true, x === -52 ? 'flk' : 'on');
  for (let x = 46; x < 88; x += 8) K.lamp(x, CEIL, 1.2, true, x === 70 ? 'flk' : 'on');
  // signage: name boards, route map, timetable, notices, advertising
  for (const x of [-22, 2, 30]) { board('st_name', 'n', P.z1 - 0.2, x, H + 2.15, 3.0, x === 2 ? 0.55 : 0); }
  for (const x of [-22, 0, 30]) board('st_name', 's', P.z0 + 0.2, x, H + 2.15, 3.0, x === -22 ? 0.5 : 0);
  board('st_route', 's', P.z0 + 0.2, -5, H + 1.95, 2.6); board('st_time', 's', P.z0 + 0.2, 4.4, H + 1.9, 1.0); board('st_notice', 's', P.z0 + 0.2, 6.2, H + 1.9, 1.0);
  board('p_ad1', 's', P.z0 + 0.2, 27, H + 1.95, 2.0); board('p_ad2', 's', P.z0 + 0.2, -38, H + 1.95, 1.7); board('p_ad3', 's', P.z0 + 0.2, 35.5, H + 1.95, 1.9, 0.35);
  board('p_ad2', 'n', P.z1 - 0.2, -12, H + 1.95, 2.0); board('p_ad1', 'n', P.z1 - 0.2, 10, H + 1.95, 2.0, 0.3); board('st_route', 'n', P.z1 - 0.2, 24.5, H + 1.95, 2.6); board('st_time', 'n', P.z1 - 0.2, -36.5, H + 1.9, 1.0);
  board('p_evac', 'n', P.z1 - 0.2, -17, H + 1.75, 0.9); board('st_notice', 'n', P.z1 - 0.2, 13.2, H + 1.8, 0.9);
  G.dec('g_graf2', -6, H + 1.6, P.z1 - 0.2, 'n', 2.6); G.dec('g_graf1', 33, H + 1.3, P.z1 - 0.2, 'n', 2.4); G.dec('g_graf1', -32, H + 1.5, P.z0 + 0.2, 's', 2.2);
  for (const [x, z, f] of [[-39, -9.8, 's'], [8, 9.8, 'n'], [38, 9.8, 'n'], [22, -9.8, 's'], [-20, 9.8, 'n']]) G.dec('g_rust', x, H + 2.9, z, f, 1.1, 3.0);
  hang('st_plat1', -22, -7, 'z', 2.6, 0.6); hang('st_plat1', 22, -7, 'z', 2.6); hang('st_plat2', -22, 7, 'z', 2.6); hang('st_plat2', 6, 7, 'z', 2.6, 0.6);
  hang('st_exA', -14, -8.2, 'x', 2.8, 0.7); hang('st_exA', 14, -8.2, 'x', 2.8); hang('st_exB', 18, 8.4, 'x', 2.8, 0.7); hang('st_exD', -30, 8.4, 'x', 2.8, 0.45);
  w.C(0, H + 2.7, -7, 0.14, 0.7, 0.7, 'paint', { collide: false, color: '#22262a' }); G.dec2('st_clock', 0, H + 2.72, -7, 'z', 0.6, 0.6, 0.14); w.C(0, H + 3.05, -7, 0.04, CEIL - H - 3.05, 0.04, 'metal', NC);
  for (const [x, z, f] of [[-36.5, -9.78, 's'], [39.78, 6.5, 'w'], [-39.78, -6.5, 'e'], [20.6, 9.78, 'n'], [-27.4, 9.78, 'n']]) K.fd('st_green', f, f === 's' || f === 'n' ? z : x, f === 's' || f === 'n' ? x : z, H + 2.72, 0.9, undefined, { glow: 0.9 });
  K.fd('st_hyd', 's', P.z0 + 0.2, -23, H + 1.0, 0.5); K.fd('st_hyd', 'n', P.z1 - 0.2, 34, H + 1.0, 0.5);
  // furniture: seats, vending machines, bins, kiosk, luggage
  for (const x of [-30.5, -6, 2.5, 22]) seats(x, -9.35, 4, -1);
  for (const x of [-22, -2, 9, 30]) seats(x, 9.35, 4, 1);
  K.vending(-24.6, -9.4, 's', 'vm_red', H); K.vending(-25.7, -9.4, 's', 'vm_blue', H); K.vending(26, 9.4, 'n', 'vm_blue', H);
  for (const [x, z] of [[-20.6, -9.4], [7, -9.4], [-9, 9.4], [34.5, 9.4]]) { w.C(x, H, z, 0.5, 0.9, 0.5, 'paint', { color: '#6a7074', noNav: true }); w.C(x, H + 0.9, z, 0.54, 0.05, 0.54, 'paint', { collide: false, color: '#2a2e30' }); }
  w.B(13, H, 8.3, 16, H + 2.3, 9.8, 'paint', { color: '#c8c2b0' }); w.B(12.9, H + 2.3, 8.2, 16.1, H + 2.42, 9.8, 'paint', { collide: false, color: '#2a6a5a' });   // platform kiosk (shuttered)
  K.fb('n', 8.3, 13.2, 15.8, H + 0.9, H + 2.0, 0, 0.04, 'mshutter', { collide: false, color: '#a0a69e' }); K.fd('p_ad2', 'w', 13, 9.05, H + 1.5, 1.2);
  K.fd('f_tabako', 'n', 8.3, 14.5, H + 2.14, 1.4, 0.3, { out: 0.02 });
  w.lootAt('jacket', -30.5, H + 0.46, -9.3, 0.3); w.lootAt('jacket', 30, H + 0.46, 9.3, 2.1);
  w.lootAt('crate', 37.5, H, 9.0, 0.2); w.lootAt('toolbox', -38.6, H, -9.2, PI / 2); w.lootAt('crate', 12.2, H, 9.1, 0.4);
  for (const [x, z, s] of [[-12, -6.5, 1.5], [18, -8, 1.1], [-33, 6, 1.6], [3, 8, 1.2], [32, 6.2, 1.4], [-26, -8.4, 0.9]]) G.puddle(x, H, z, s, s * 0.7);
  for (const [x, z, s] of [[-18, -2.2, 1.8], [10, 2.4, 1.5], [26, -1.6, 2.2], [-34, -1.8, 1.4]]) G.puddle(x, TR + 0.06, z, s, s * 0.45);
  for (let i = 0; i < 16; i++) K.litter(-38 + Rn() * 76, (Rn() < 0.5 ? -1 : 1) * (5 + Rn() * 4), 1.2 + Rn() * 0.8, H, Rn() * 6);
  for (let i = 0; i < 8; i++) K.stain(-38 + Rn() * 76, (Rn() < 0.5 ? -1 : 1) * (5 + Rn() * 4.5), 1.8 + Rn() * 1.6, H, Rn() * 6);
  for (const [x, z] of [[-16, 6.2], [-15.2, 6.9], [28, -8.6]]) w.C(x, H, z, 0.7, 0.5, 0.45, 'paint', { color: ['#3a3a5a', '#6a3a2a', '#2a4a3a'][Math.abs(Math.round(x)) % 3], noNav: true });   // abandoned suitcases

  // ---- abandoned train on the south track (three cars, the east one half gutted)
  trainCar(w, K, -36, -15.6, 0.4, 3.8, { cab: 'w', seed: 1, lamps: ['flk', 'off', 'on', 'off'], closedS: [1], closedN: [0, 2] });
  trainCar(w, K, -15.4, 5.2, 0.4, 3.8, { seed: 2, lamps: ['off', 'flk', 'off', 'off'], closedS: [], closedN: [1] });
  trainCar(w, K, 5.4, 26, 0.4, 3.8, { cab: 'e', seed: 3, lamps: ['off', 'off', 'off', 'on'], closedS: [0], closedN: [] });
  const tf = UG + 0.02;
  w.lootAt('jacket', -28.2, tf + 0.47, 0.85, 0.2); w.lootAt('crate', -21, tf, 2.1, 0.1); w.lootAt('jacket', -7.2, tf + 0.47, 3.35, 2.0);
  w.lootAt('medcase', -12.0, tf, 2.1); w.lootAt('filing', 4.4, tf, 1.2, -PI / 2); w.lootAt('toolbox', 14.2, tf, 2.4, 0.3); w.lootAt('jacket', 20.4, tf + 0.47, 0.85, 1.2);
  // maintenance trolley on the north track + debris
  w.C(-6, TR, -2, 2.4, 0.9, 1.8, 'rust'); w.C(-6, TR + 0.9, -2, 1.0, 0.8, 1.0, 'metal'); w.B(-7.3, TR + 0.9, -2.95, -4.7, TR + 0.96, -1.05, 'paint', { collide: false, color: '#c8a020' });
  w.lootAt('toolbox', -6.4, TR + 1.7, -2.1);
  w.C(16, TR, -1.6, 1.2, 1.2, 1.2, 'wood'); w.C(17.2, TR, -2.6, 1.2, 0.7, 1.0, 'wood');
  for (const [x, z] of [[-13, -1.2], [-12.4, -2.6]]) K.drum(x, z, TR, '#6a2a2a');

  // ---- collapsed piece of the avenue: rubble mound up to the street (invisible steps under a lumpy slope)
  {
    const C = COLLAPSE, n = 22, rise = -TR / n, run = (C.x1 - C.x0 - 0.4) / n;
    for (let i = 0; i < n; i++) w.B(C.x0 + 0.2 + i * run, TR, C.z0 + 0.6, C.x1 - 0.2, TR + (i + 1) * rise, C.z1 - 0.6, 'concreteDark', { visible: false });
    const nx = 11, nzz = 4, hg = [];
    for (let j = 0; j <= nzz; j++) { hg.push([]); for (let i = 0; i <= nx; i++) hg[j].push(0.1 + Rn() * 0.16); }
    const Pm = (i, j) => [C.x0 + 0.2 + ((C.x1 - C.x0 - 0.4) * i) / nx, TR + (-TR * i) / nx + hg[j][i] * (i === nx ? 0.2 : 1), C.z0 + 0.6 + ((C.z1 - C.z0 - 1.2) * j) / nzz];
    for (let j = 0; j < nzz; j++) for (let i = 0; i < nx; i++) G.slope(Pm(i, j + 1), Pm(i + 1, j + 1), Pm(i + 1, j), Pm(i, j), ['#6a675f', '#5c5a54', '#737068', '#62605a'][Math.floor(Rn() * 4)]);
    for (const z of [C.z0 + 0.6, C.z1 - 0.6]) G.slope([C.x0 + 0.2, TR, z], [C.x1 - 0.2, TR, z], [C.x1 - 0.2, 0, z], [C.x0 + 0.2, TR + 0.2, z], '#55534e');   // flanks of the mound
    for (let i = 0; i < n; i += 2) for (let k = 0; k < 3; k++) rocks.push([C.x0 + 0.4 + (i + Rn()) * run, TR + (i + 1) * rise + 0.02, C.z0 + 1.0 + k * 1.9 + (Rn() - 0.5) * 0.9, 0.22 + Rn() * 0.26]);
    for (let k = 0; k < 18; k++) rocks.push([C.x0 - 3 + Rn() * 3, H + 0.12, -9 + Rn() * 5, 0.25 + Rn() * 0.45]);
    for (let k = 0; k < 10; k++) rocks.push([C.x0 - 1 + Rn() * 6, TR + 0.15, -3.5 + Rn() * 3, 0.3 + Rn() * 0.5]);
    w.B(C.x0 - 2.2, H, -9.0, C.x0, H + 0.6, -5.8, 'concreteDark', { color: '#8a8880' });   // spill on the platform
    // tilted slab pieces (asphalt on top) and rebar hanging from the broken edge
    for (const [x, y, z, sx, sz, rx, rz, ry] of [[C.x0 + 1.6, TR + 1.2, C.z0 + 1.6, 2.6, 2.0, 0.5, 0.2, 0.3], [C.x0 + 4.6, TR + 3.2, C.z1 - 1.5, 2.2, 1.8, -0.35, 0.5, 1.2], [C.x0 - 0.8, H + 0.5, -7.2, 2.4, 1.6, 0.2, -0.3, 0.5], [C.x0 + 6.4, TR + 4.6, C.z0 + 1.9, 1.8, 1.5, 0.3, 0.45, 2.0]]) { G.inst('box', x, y, z, sx, 0.34, sz, '#b0aea4', ry, rx, rz); G.inst('box', x, y + 0.19, z, sx * 0.98, 0.06, sz * 0.98, '#4a4a48', ry, rx, rz); }
    w.B(C.x0 - 0.1, CEIL - 0.9, C.z0, C.x0 + 0.5, CEIL, C.z1, 'concreteDark', NC);
    for (let i = 0; i < 9; i++) { const x = C.x0 + 0.3 + i * 0.9; w.B(x, CEIL - 0.5 - Rn() * 1.1, C.z1 - 0.05, x + 0.035, CEIL, C.z1 - 0.015, 'rust', NC); w.B(x + 0.4, CEIL - 0.4 - Rn() * 0.9, C.z0 + 0.015, x + 0.435, CEIL, C.z0 + 0.05, 'rust', NC); }
    w.lootAt('crate', 36.9, -5, -5.0, -0.9);   // on the platform beside the hole (it used to be buried in the slabs)
  }

  // ---- ticket hall
  const T = UGR.TH;
  uw('x', T.z0, T.x0 - 0.2, T.x1 + 0.2, [hi(0, 4)]);
  uw('z', T.x0, T.z0, T.z1, [dr(-14.5)]);
  uw('z', T.x1, T.z0, T.z1, [dr(-24.5, 2.2)]);
  band('s', T.z0 + 0.2, T.x0, T.x1, [[-2, 2]]); band('e', T.x0 + 0.2, T.z0, T.z1, [[-15.5, -13.5]]); band('w', T.x1 - 0.2, T.z0, T.z1, [[-25.6, -23.4]]);
  band('n', P.z0 - 0.2, T.x0, T.x1, [[-18, -10], [10, 18]]);
  for (const x of [-14, -6, 6, 14]) { w.C(x, H, -18, 0.6, CEIL - H, 0.6, 'mwtile', { color: '#b9c4bc' }); w.C(x, H + 1.0, -18, 0.63, 0.16, 0.63, 'paint', { collide: false, color: LINE }); w.C(x, H, -18, 0.66, 0.18, 0.66, 'paint', { collide: false, color: '#2e3234' }); }
  for (let x = -20; x <= 20; x += 8) w.B(x - 0.25, CEIL - 0.4, T.z0 + 0.2, x + 0.25, CEIL, T.z1 - 0.2, 'concrete', { collide: false, color: '#8a8880' });
  // ticket gates: cabinets with a 3 m staffed lane in the middle (bots path through it)
  for (const s of [-1, 1]) for (let k = 0; k < 9; k++) {
    const x = s * (1.65 + k * 1.3);
    w.look('gatepost', () => {
    w.C(x, H, -16, 0.3, 1.0, 1.7, 'paint', { color: '#aeb4b0', surface: 'metal' });
    G.dec('st_gatetop', x, H + 1.0, -16, 'u', 0.28, 1.66, { off: 0.004 });
    w.B(x - 0.15, H, -16.86, x + 0.15, H + 1.0, -16.85, 'paint', { collide: false, color: '#2a8a6a' });
    }, (put) => put('gatepost', x, H, -16, 0, { s: [1.07, 0.98, 1.18] }));
    if (k < 8 && (k + (s > 0 ? 1 : 0)) % 3 !== 0) w.B(x + s * 0.15, H + 0.55, -16.05, x + s * 0.72, H + 0.9, -15.95, 'paint', { color: '#c8201c' });   // closed paddle
  }
  w.B(-23.8, H, -16.2, -12.2, H + 1.05, -15.8, 'paint', { color: '#7a7e7a' }); w.B(12.2, H, -16.2, 23.8, H + 1.05, -15.8, 'paint', { color: '#7a7e7a' });
  hang('st_gate', 0, -17.2, 'x', 3.6, 0.5); hang('st_exA', 0, -23.6, 'x', 2.8, 0.75); hang('st_exC', 20, -21.5, 'x', 2.8, 0.45, H + 2.7); hang('st_plat1', -14, -11.4, 'x', 2.6); hang('st_plat2', 14, -11.4, 'x', 2.6, 0.5);
  // ticket machines + fare table + office window + kiosk
  w.B(-21.4, H, -25.8, -6.6, H + 4.3, -25.3, 'paint', { color: '#8a9096' });
  for (let x = -20; x <= -8; x += 2.4) { w.C(x, H, -25.0, 1.5, 1.9, 0.7, 'paint', { color: '#5f6b76', surface: 'metal' }); G.dec('st_tvm', x, H + 0.98, -24.65, 's', 1.2, 1.8); }
  board('st_fare', 's', -25.3, -14, H + 2.95, 4.6, 0.4); board('st_kippu', 's', -25.3, -14, H + 3.75, 3.2); board('st_route', 's', T.z0 + 0.2, -3.9, H + 1.9, 2.4);
  K.counter(8, -25.8, 20, -24.6, H, '#5a6670');
  w.B(8, H + 1.05, -25.8, 8.15, H + 2.5, -24.6, 'paint', { color: '#3a4046' }); w.B(19.85, H + 1.05, -25.8, 20, H + 2.5, -24.6, 'paint', { color: '#3a4046' }); w.B(8, H + 2.5, -25.8, 20, H + 2.7, -24.6, 'paint', { color: '#3a4046' });
  for (const x of [10, 13.9, 17.8]) G.glass(x - 1.7, H + 1.5, -24.68, x + 1.7, H + 2.5, -24.64);
  K.fd('st_office', 's', -24.6, 14, H + 2.86, 2.2, undefined, { out: 0.01 });
  w.lootAt('computer', 12, H + 1.05, -25.3, 0); w.lootAt('filing', 21.6, H, -20.4, -PI / 2); w.lootAt('jacket', 16, H + 1.05, -25.2, 1.1);
  K.counter(-4, -11.8, 3, -10.6, H, '#7a5a3a'); w.B(-4.2, H + 2.2, -12.4, 3.2, H + 2.34, -10.2, 'paint', { collide: false, color: '#2a6a5a' });   // kiosk
  for (const x of [-4.1, 3.1]) w.C(x, H, -12.3, 0.1, 2.2, 0.1, 'metal', { noNav: true });
  K.fd('p_ad2', 'n', -10.2, -0.5, H + 1.7, 1.6, undefined, { out: 0.005 }); K.fb('n', -12.4, -4.2, 3.2, H + 2.0, H + 2.2, 0, 0.02, 'paint', { collide: false, color: '#e8e0c8' });
  for (let i = 0; i < 5; i++) w.C(-3.4 + i * 1.4, H + 1.05, -11.2, 0.5, 0.22, 0.4, 'paint', { collide: false, color: ['#c8a040', '#b83a2a', '#e8e0d0', '#3a6a9a', '#8a5a2a'][i] });
  w.lootAt('crate', 4.3, H, -11.0, 0.3); w.lootAt('crate', 22.8, H, -11.2, 0.4);
  for (let x = -18; x <= 18; x += 6) for (const z of [-22, -13]) K.lamp(x, CEIL - 0.42, z, false, (x + z) % 4 === 0 ? 'off' : x === 6 && z === -22 ? 'flk' : 'on', 0.42);
  board('p_evac', 'w', T.x1 - 0.2, -18, H + 1.8, 0.9); board('st_notice', 'w', T.x1 - 0.2, -16.6, H + 1.8, 0.9); board('p_ad3', 'w', T.x1 - 0.2, -13, H + 1.9, 1.8); board('p_ad1', 'e', T.x0 + 0.2, -20, H + 1.9, 1.9, 0.3);
  K.fd('st_staff', 'e', T.x0 + 0.2, -14.5, H + 2.98, 1.2); K.fd('st_green', 's', T.z0 + 0.2, 3.2, H + 2.9, 0.9, undefined, { glow: 0.9 });
  K.vending(23.4, -14, 'w', 'vm_red', H); K.vending(23.4, -15.2, 'w', 'vm_tabako', H);
  seats(-21.4, -10.75, 4, 1);
  for (const [x, z, s] of [[5, -20.5, 1.4], [-9, -13.8, 1.1], [17, -12.5, 1.3]]) G.puddle(x, H, z, s, s * 0.8);
  for (let i = 0; i < 9; i++) K.litter(-22 + Rn() * 44, -24 + Rn() * 13, 1.3 + Rn(), H, Rn() * 6);
  // camp of the squatters behind the gates: bedrolls, drums, crates
  for (const [x, z] of [[-9, -22.5], [-6.6, -23.2]]) { w.C(x, H, z, 1.9, 0.12, 0.8, 'paint', { collide: false, color: '#4a5a3a' }); w.C(x - 0.7, H + 0.12, z, 0.4, 0.12, 0.6, 'paint', { collide: false, color: '#8a8470' }); }
  K.drum(-11.2, -23.6, H, '#3a3a3a'); w.C(-4.6, H, -23.8, 1.1, 0.7, 0.8, 'wood', { noNav: false });
  // stairways (north to the plaza, south to the avenue's south side, south-west to the market lane)
  stairway(w, K, UGR.SA, 'n'); stairway(w, K, UGR.SB, 's'); stairway(w, K, UGR.SD, 's');

  // ---- link corridor to the hotel basement stair (exit B1)
  const HCr = UGR.HC;
  uw('x', HCr.z0, T.x1 + 0.2, HCr.x1 + 0.2, [{ at: 34, w: 3.6, y0: 0.5, y1: 3.4 }]);
  uw('x', HCr.z1, T.x1, HCr.x1 + 0.2);
  uw('z', HCr.x1, HCr.z0, HCr.z1);
  band('n', HCr.z1 - 0.2, 24.2, 35.8); band('s', HCr.z0 + 0.2, 24.2, 35.8, [[32.2, 35.8]]);
  board('p_ad1', 'n', HCr.z1 - 0.2, 27.5, H + 1.9, 1.9, 0.5); board('p_ad3', 'n', HCr.z1 - 0.2, 31, H + 1.9, 1.9); board('p_matsuri', 's', HCr.z0 + 0.2, 28, H + 1.8, 1.0);
  K.fd('st_exC', 'w', HCr.x1 - 0.2, -24, H + 2.9, 2.4, undefined, { glow: 0.5 }); K.fd('f_hotel', 's', HCr.z0 + 0.2, 34, H + 3.3, 2.6);
  K.lamp(28, CEIL - 0.05, -24, false, 'flk'); K.lamp(34, CEIL - 0.05, -24, false, 'on');
  w.C(35.2, H, -22.7, 0.9, 1.1, 0.7, 'wood'); w.lootAt('jacket', 25.2, H, -22.7, 0.7); w.lootAt('crate', 35.2, H + 1.1, -22.7, 0.2);
  G.puddle(30, H, -23.6, 1.3, 0.7);
  stairway(w, K, UGR.SH, 'n');

  // ---- staff rooms (west) + locked signal room
  const S = UGR.WR;
  uw('x', S.z0, S.x0 - 0.2, S.x1 + 0.2, [], 'concrete');
  uw('z', S.x0, S.z0, S.z1, [], 'concrete');
  w.wall('z', -30, -16, -10, H, CEIL - H, 0.2, 'mplaster', [D(-12.5, 2.0)], { color: '#9aa69c' });
  w.wall('x', -16, -40, -30, H, CEIL - H, 0.2, 'mplaster', [], { color: '#9aa69c' });
  K.lockers(-39.6, H, -15.55, 9, true); K.lockers(-39.55, H, -13.9, 3, false, '#5a6a4a');
  w.C(-33.4, H, -15.3, 2.2, 0.44, 0.5, 'wood', { noNav: true });   // changing bench
  w.lootAt('jacket', -34.5, H, -11.0, 0.4); w.lootAt('medcase', -39.5, H, -11.2, PI / 2);
  K.desk(-25.6, H, -21.5, true); K.desk(-28.6, H, -22.6, true); w.lootAt('filing', -24.6, H, -23.4, -PI / 2); w.lootAt('toolbox', -29.4, H, -10.8);
  w.C(-25.2, H, -17.4, 0.7, 1.9, 0.9, 'paint', { color: '#6a7074' }); K.fd('st_time', 'w', -24.2, -19.6, H + 1.7, 0.9); K.fd('st_route', 'e', -29.9, -22.5, H + 1.9, 1.6);
  K.fd('st_staff', 's', P.z0 + 0.2, -27.5, H + 2.6, 1.2); K.fd('st_staff', 's', P.z0 + 0.2, -34.5, H + 2.6, 1.2);
  K.lamp(-35, CEIL, -13, false, 'flk'); K.lamp(-27, CEIL, -18, true, 'on');
  addLockedRoom(w, {
    id: 'met_signal', name: '信号制御室', key: 'kc_met_sig',
    x0: -40, z0: -24, x1: -30, z1: -16, y0: H, h: CEIL - H, t: 0.2, walls: 'e', roof: false, floor: false, mat: 'concrete',
    door: { side: 'e', at: -20, w: 1.2, h: 2.2, color: '#3a5a48' },
    loot: [
      { type: 'computer', table: 'lk_server', x: -37.0, y: H + 0.75, z: -23.3 }, { type: 'safe', table: 'lk_met_safe1', x: -39.3, z: -16.9, rot: PI / 2 },
      { type: 'military', table: 'lk_military', x: -31.0, z: -23.3 }, { type: 'filing', x: -39.3, z: -20.2, rot: PI / 2 },
      { type: 'toolbox', x: -33.6, y: H + 0.75, z: -23.2 },
    ],
    props: (ww) => {
      ww.B(-39.8, H, -23.9, -31.8, H + 0.75, -22.7, 'paint', { color: '#3a3f44' });   // control desk
      ww.B(-39.8, H + 0.75, -23.95, -31.8, H + 2.6, -23.85, 'paint', { color: '#1d2227' });
      for (let i = 0; i < 9; i++) ww.B(-39.4 + i * 0.85, H + 1.4 + (i % 3) * 0.3, -23.84, -39.0 + i * 0.85, H + 1.5 + (i % 3) * 0.3, -23.8, i % 4 ? 'mlampRed' : 'mlampOn', { collide: false });
      G.dec('st_route', -35.8, H + 2.1, -23.85, 's', 3.4, 1.0, { glow: 0.35 });   // track diagram panel
      for (const z of [-18.2, -17.2]) ww.C(-33.2, H, z, 0.8, 2.0, 0.8, 'paint', { color: '#4a5258' });   // relay cabinets
      K.lamp(-35, CEIL, -20, false, 'on');
    },
  });

  // ---- west tunnel: crater ramp, cave-in, niche
  const TW = UGR.TW;
  uw('x', TW.z0, TW.x0 - 0.2, TW.x1, [{ at: -61, w: 10, y0: 0, y1: wh }, { at: -77, w: 6, y0: 0, y1: 3.2 }], 'mtunnel', TR, wh, TUN);
  uw('x', TW.z1, TW.x0 - 0.2, TW.x1, [], 'mtunnel', TR, wh, TUN);
  uw('z', TW.x0, TW.z0, TW.z1, [], 'mtunnel', TR, wh, TUN);
  // retaining walls of the crater ramp (from the track bed up to a rim at street level)
  for (const x of [RAMP.x0, RAMP.x1]) w.wall('z', x, RAMP.z0, RAMP.z1 + 0.2, TR, -TR + 0.9, 0.5, 'concreteDark');
  w.wall('x', CRATER.z1, CRATER.x0 - 0.25, CRATER.x1 + 0.25, CEIL, 1.4, 0.5, 'concreteDark');   // south rim (street)
  for (let i = 0; i < 40; i++) { const x = -65.5 + Rn() * 9, z = 0.5 + Rn() * 3.3; rocks.push([x, TR + 0.05, z, 0.3 + Rn() * 0.5]); }
  for (let i = 0; i < 46; i++) { const x = -65.5 + Rn() * 9, z = -23 + Rn() * 18.5; rocks.push([x, metroHeight(x, z) + 0.05, z, 0.22 + Rn() * 0.45]); }
  for (let i = 0; i < 30; i++) rocks.push([-88 + Rn() * 4, TR + Rn() * 4, -3.8 + Rn() * 7.6, 0.7 + Rn() * 0.9]);   // cave-in
  for (const [x, z, sx, sz, rx, rz, ry] of [[-62.5, -17, 3.0, 2.2, 0.32, 0.1, 0.4], [-58.5, -9, 2.4, 2.0, 0.3, -0.25, 1.9], [-63.5, -6.5, 2.2, 1.6, 0.42, 0.2, 2.6], [-59, 1.8, 2.6, 1.8, -0.2, 0.3, 0.8], [-60.5, -21, 2.0, 1.6, 0.2, -0.15, 1.1]]) { const y = metroHeight(x, z) + 0.3; G.inst('box', x, y, z, sx, 0.3, sz, '#a8a69c', ry, rx, rz); G.inst('box', x, y + 0.17, z, sx * 0.98, 0.05, sz * 0.98, '#454543', ry, rx, rz); }
  w.B(-88, TR, -4, -84.6, CEIL, -0.4, 'concreteDark'); w.B(-88, TR, 2.6, -84.2, CEIL, 4, 'concreteDark');   // cave-in (gap at z −0.4..2.6)
  w.B(-88, TR + 2.6, -0.4, -86.5, CEIL, 2.6, 'concreteDark');
  // niche (hidden stash)
  const A = UGR.AL;
  uw('x', A.z0, A.x0 - 0.2, A.x1 + 0.2, [], 'mtunnel', TR, 3.2, TUN);
  uw('z', A.x0, A.z0, A.z1, [], 'mtunnel', TR, 3.2, TUN);
  uw('z', A.x1, A.z0, A.z1, [], 'mtunnel', TR, 3.2, TUN);
  w.B(A.x0, TR + 3.2, A.z0, A.x1, CEIL, A.z1, 'concrete');
  w.lootAt('military', -77, TR, -7.4); w.lootAt('crate', -79.3, TR, -5.0, PI / 2); w.lootAt('medcase', -74.7, TR, -7.5);
  K.lamp(-77, TR + 3.2, -6, false, 'on');
  w.lootAt('crate', -46, TR, 3.3, 0.1); w.lootAt('toolbox', -70, TR, -3.5);
  // derailed maintenance car (cover in the tunnel)
  w.B(-52, TR, -3.6, -46, TR + 0.7, -0.4, 'rust'); w.B(-52, TR + 0.7, -3.6, -46, TR + 2.4, -0.4, 'paint', { color: '#c8a020' });
  w.B(-52.02, TR + 1.4, -3.62, -49.4, TR + 2.1, -0.38, 'paint', { color: '#1c2226', collide: false }); w.B(-52.02, TR + 0.75, -3.62, -45.98, TR + 0.95, -0.38, 'paint', { color: '#1a1a1a', collide: false });
  G.dec('tr_line', -47.6, TR + 1.6, -0.4, 's', 1.6); G.dec('g_rust', -48.4, TR + 1.5, -0.4, 's', 1.0, 1.7);
  tunnelDress(w, K, -88, -40, [[-66, -56], [-80, -74]], [[-66, -56]], Rn);
  for (const [x, z, s] of [[-45, 1.5, 2.0], [-72, -1.5, 2.4], [-80, 2.4, 1.6], [-54, -2.4, 1.2]]) G.puddle(x, TR + 0.06, z, s, s * 0.5);
  K.fd('st_km', 's', TW.z0 + 0.2, -43, TR + 1.9, 0.6); K.fd('p_danger', 'n', TW.z1 - 0.2, -70, TR + 1.9, 1.4); G.dec('g_graf2', -50, TR + 1.8, TW.z1 - 0.2, 'n', 2.6);

  // ---- east tunnel + substation + vent shaft
  const TE = UGR.TE;
  uw('x', TE.z0, TE.x0, TE.x1 + 0.2, [{ at: 70, w: 4, y0: 0, y1: 3.2 }], 'mtunnel', TR, wh, TUN);
  uw('x', TE.z1, TE.x0, TE.x1 + 0.2, [], 'mtunnel', TR, wh, TUN);
  uw('z', TE.x1, TE.z0, TE.z1, [], 'mtunnel', TR, wh, TUN);
  for (let x = 46; x < 86; x += 6) { w.C(x, TR, 0, 0.5, CEIL - TR, 0.5, 'concrete'); w.C(x, TR, 0, 0.56, 0.9, 0.56, 'paint', { collide: false, color: x % 12 === 4 ? '#c8a020' : '#2a2a2a' }); }
  w.C(58, TR, 2.2, 1.4, 1.0, 2.4, 'wood'); w.C(58, TR + 1.0, 2.2, 1.2, 0.7, 1.2, 'wood');
  w.lootAt('crate', 61, TR, 2.8, 0.2);
  tunnelDress(w, K, 40, 88, [[68, 72]], [], Rn);
  for (const [x, z, s] of [[50, -2, 2.0], [64, 2.2, 1.6], [76, -1.6, 2.2]]) G.puddle(x, TR + 0.06, z, s, s * 0.5);
  K.fd('st_km', 'n', TE.z1 - 0.2, 43, TR + 1.9, 0.6); K.fd('st_sub', 's', TE.z0 + 0.2, 66.6, TR + 2.4, 1.4);
  // vent shaft at the east end (ladder up to the grating, daylight falling in)
  w.B(83.5, CEIL, -1.8, 87.8, 0.2, 1.8, 'concreteDark', NC);
  w.B(84, CEIL - 0.04, -1.3, 87.3, CEIL, 1.3, 'mlampOn', NC);
  for (let x = 84.2; x < 87.3; x += 0.45) w.B(x, CEIL - 0.08, -1.3, x + 0.08, CEIL - 0.03, 1.3, 'rust', NC);
  for (let y = TR + 0.4; y < CEIL; y += 0.35) w.B(87.4, y, -0.4, 87.6, y + 0.05, 0.4, 'rust', NC);
  for (const z of [-0.45, 0.45]) w.B(87.4, TR, z - 0.03, 87.6, CEIL, z + 0.03, 'rust', NC);
  K.lamp(85, CEIL - 0.3, 2.6, true, 'on', 0.3); K.fd('st_green', 'w', TE.x1 - 0.2, -2.6, TR + 2.6, 0.9, undefined, { glow: 0.9 });
  // substation room
  const Mr = UGR.MR;
  uw('x', Mr.z0, Mr.x0 - 0.2, Mr.x1 + 0.2, [hi(80, 3.6)], 'concrete');
  uw('z', Mr.x0, Mr.z0, Mr.z1, [], 'concrete');
  uw('z', Mr.x1, Mr.z0, Mr.z1, [], 'concrete');
  for (const [cx, cz] of [[67, -16], [72, -16], [67, -9], [72, -9]]) {
    w.C(cx, H, cz, 3.0, 2.6, 2.2, 'paint', { color: '#6a7a72', surface: 'metal' }); w.C(cx, H + 2.6, cz, 0.4, 1.0, 0.4, 'rust', NC);
    for (const dx of [-0.9, 0, 0.9]) G.inst('cyl', cx + dx, H + 2.6, cz + 0.5, 0.22, 0.5, 0.22, '#c8c4b4');
    G.dec('st_sub', cx, H + 1.7, cz + 1.1, 's', 1.2); G.dec('g_rust', cx - 0.8, H + 1.4, cz + 1.1, 's', 0.8, 2.2);
    for (let i = 0; i < 6; i++) w.B(cx - 1.3 + i * 0.5, H + 0.3, cz + 1.1, cx - 1.0 + i * 0.5, H + 0.9, cz + 1.12, 'paint', { collide: false, color: '#3a4440' });
  }
  for (const z of [-12.5]) w.B(65, CEIL - 0.5, z - 0.25, 81.5, CEIL - 0.44, z + 0.25, 'metal', NC);
  w.B(76, H, -19.7, 77.6, H + 2.2, -18.9, 'paint', { color: '#5a5f55' });
  for (let i = 0; i < 6; i++) w.B(76.12 + i * 0.24, H + 1.3 + (i % 2) * 0.3, -18.9, 76.24 + i * 0.24, H + 1.4 + (i % 2) * 0.3, -18.87, i % 3 ? 'mlampRed' : 'mlampOn', NC);
  w.lootAt('toolbox', 77.8, H, -6.0); w.lootAt('computer', 76.8, H + 0.75, -12.4, -PI / 2); K.desk(77.4, H, -12.5, true);
  w.lootAt('crate', 64.8, H, -5.2, 0.3); w.lootAt('safe', 81.2, H, -15.0, -PI / 2);
  K.lamp(70, CEIL, -12.5, false, 'flk'); K.lamp(78, CEIL, -9, true, 'on'); K.lamp(80.6, CEIL, -17, false, 'on');
  K.drum(80.8, -5.2, H, '#6a5a2a'); K.drum(79.9, -5.0, H, '#2a4a6a'); G.puddle(75, H, -6.5, 1.4, 0.8);
  stairway(w, K, UGR.SC, 'n', 'concrete');
}

/** Tunnel lining details between x0..x1: ribs, cable trays (south wall), pipes (north wall), refuge marks. */
function tunnelDress(w, K, x0, x1, nGaps, sGaps, Rn) {
  const G = K.g, NC = { collide: false };
  const inGap = (g, x) => g.some(([a, b]) => x > a - 0.6 && x < b + 0.6);
  for (let x = x0 + 3; x < x1 - 1; x += 6) {
    if (!inGap(nGaps, x)) w.B(x - 0.2, TR, -3.8, x + 0.2, CEIL, -3.62, 'concrete', { collide: false, color: '#77756c' });
    if (!inGap(sGaps, x)) w.B(x - 0.2, TR, 3.62, x + 0.2, CEIL, 3.8, 'concrete', { collide: false, color: '#77756c' });
    if (!inGap(sGaps, x) && !inGap(nGaps, x)) w.B(x - 0.2, CEIL - 0.22, -3.8, x + 0.2, CEIL, 3.8, 'concrete', { collide: false, color: '#77756c' });
  }
  for (const [a, b] of spans(x0, x1, sGaps)) {
    for (const [y, c] of [[1.7, '#1a1a1c'], [2.3, '#2a2a2e'], [2.9, '#3a2a22']]) {
      w.B(a, TR + y, 3.5, b, TR + y + 0.04, 3.8, 'metal', NC);
      w.B(a, TR + y + 0.04, 3.56, b, TR + y + 0.12, 3.66, 'paint', { collide: false, color: c }); w.B(a, TR + y + 0.04, 3.68, b, TR + y + 0.1, 3.76, 'paint', { collide: false, color: '#16161a' });
    }
    for (let x = a + 1; x < b; x += 14) { K.fb('n', 3.8, x, x + 1.4, TR + 0.2, TR + 1.4, 0, 0.012, 'paint', { collide: false, color: '#c8a020' }); K.fb('n', 3.8, x + 0.3, x + 1.1, TR + 0.5, TR + 1.1, 0.012, 0.02, 'paint', { collide: false, color: '#16181a' }); }
  }
  for (const [a, b] of spans(x0, x1, nGaps)) {
    w.B(a, TR + 3.3, -3.8, b, TR + 3.5, -3.6, 'rust', NC); w.B(a, TR + 3.0, -3.8, b, TR + 3.1, -3.7, 'paint', { collide: false, color: '#3a5a4a' });
    for (let x = a + 2; x < b; x += 9) G.dec('g_rust', x + Rn() * 3, TR + 2.4, -3.8, 's', 1.2, 3.4);
  }
  for (const [a, b] of spans(x0, x1, sGaps)) for (let x = a + 4; x < b; x += 11) G.dec('g_rust', x + Rn() * 3, TR + 1.2, 3.8, 'n', 1.0, 2.4);
  // signal heads at the station ends (one still showing red)
  const sx = Math.abs(x0) < Math.abs(x1) ? x0 + 3 : x1 - 3;
  w.C(sx, TR, -3.45, 0.12, 2.6, 0.12, 'metal', NC); w.C(sx, TR + 2.6, -3.45, 0.34, 0.8, 0.2, 'paint', { collide: false, color: '#16181a' });
  w.C(sx, TR + 3.05, -3.34, 0.14, 0.14, 0.03, 'mlampRed', NC); w.C(sx, TR + 2.8, -3.34, 0.14, 0.14, 0.03, 'paint', { collide: false, color: '#1c2a1c' });
}

/** Straight stair from the underground floor (UG) up to the street (0), climbing towards `dir`. */
function stairway(w, K, r, dir, mat = 'mwtile') {
  const NC = { collide: false };
  const cx = (r.x0 + r.x1) / 2, wd = r.x1 - r.x0 - 0.4;
  const wh = CEIL - TR;
  const len = Math.ceil(-UG / 0.24) * 0.32;
  if (dir === 'n') w.stairs(cx, r.z0 + len, 'n', wd, -UG, UG, 'concrete');
  else w.stairs(cx, r.z1 - len, 's', wd, -UG, UG, 'concrete');
  w.wall('z', r.x0, r.z0, r.z1, TR, wh + 0.5, 0.4, mat);
  w.wall('z', r.x1, r.z0, r.z1, TR, wh + 0.5, 0.4, mat);
  const end = dir === 'n' ? r.z0 : r.z1;
  w.wall('x', end, r.x0 - 0.2, r.x1 + 0.2, TR, wh + 0.5, 0.4, mat);
  // handrails at street level (sides + the far end), open at the top of the stair
  K.rail(r.x0 - 0.25, r.z0, r.x0 - 0.15, r.z1, 0);
  K.rail(r.x1 + 0.15, r.z0, r.x1 + 0.25, r.z1, 0);
  const far = dir === 'n' ? r.z1 : r.z0;
  K.rail(r.x0 - 0.25, far - 0.05, r.x1 + 0.25, far + 0.05, 0);
  // line band on the stair walls, non-slip nosing stripe at the foot, lamp at the bottom
  if (mat === 'mwtile') for (const [side, fx] of [['e', r.x0 + 0.2], ['w', r.x1 - 0.2]]) { K.fb(side, fx, r.z0 + 0.2, r.z1 - 0.2, -1.3, -1.14, 0, 0.012, 'paint', { collide: false, color: LINE }); }
  const foot = dir === 'n' ? r.z0 + len : r.z1 - len;
  w.B(r.x0 + 0.2, UG, foot - 0.08, r.x1 - 0.2, UG + 0.006, foot + 0.08, 'paint', { collide: false, color: '#d8b020' });
  if (wd > 2.4) { const s = dir === 'n' ? -1 : 1; for (let i = 0; i < 5; i++) w.B(cx - 0.03, UG + 1.0 + i * 1.0, foot + s * (i * 1.33 + 0.5), cx + 0.03, UG + 1.06 + i * 1.0, foot + s * (i * 1.33 + 1.9), 'metal', NC); }
  K.lamp(cx, CEIL, dir === 'n' ? r.z1 + 1.2 : r.z0 - 1.2, false, 'on');
}

/** Train car between x0..x1 on the track at z0..z1 (floor at platform height, 2 m doorways on both sides). */
function trainCar(w, K, x0, x1, z0, z1, o = {}) {
  const G = K.g, NC = { collide: false };
  const R = mulberry32((o.seed || 1) * 7919);
  const fl = UG + 0.02, top = fl + 2.45, zc = (z0 + z1) / 2;
  const body = { color: '#b9bdb6', surface: 'metal' }, band = { color: LINE, collide: false };
  w.B(x0 + 0.4, TR + 0.3, z0 + 0.3, x1 - 0.4, fl - 0.12, z1 - 0.3, 'paint', { color: '#2a2c2e', surface: 'metal' });   // underframe
  for (const bx of [x0 + 3, x1 - 3]) w.B(bx - 1.6, TR, z0 + 0.15, bx + 1.6, TR + 0.75, z1 - 0.15, 'paint', { color: '#1e2022', surface: 'metal' });   // bogies
  w.B(x0, fl - 0.12, z0, x1, fl, z1, 'paint', { color: '#3a3e40', surface: 'metal' });
  w.B(x0 + 0.06, fl, z0 + 0.06, x1 - 0.06, fl + 0.01, z1 - 0.06, 'floor', { collide: false, color: '#9a9484' });
  w.B(x0 - 0.05, top, z0 - 0.04, x1 + 0.05, top + 0.2, z1 + 0.04, 'paint', { color: '#8e928c', surface: 'metal' });   // roof
  for (const k of [0.3, 0.7]) w.C(x0 + (x1 - x0) * k, top + 0.2, zc, 3.2, 0.32, 1.9, 'paint', { color: '#74787a', surface: 'metal' });
  const L = x1 - x0, snap = (v) => Math.round(v - 0.5) + 0.5;
  const doors = [0.17, 0.5, 0.83].map((k) => snap(x0 + L * k));
  const side = (z, s, closed, sideName) => {    // s = outward sign
    const segs = spans(x0, x1, doors.map((d) => [d - 1.0, d + 1.0]));
    for (const [a, b] of segs) {
      w.B(a, fl, z - 0.06, b, fl + 0.92, z + 0.06, 'paint', body);
      w.B(a, fl + 1.86, z - 0.06, b, top, z + 0.06, 'paint', body);
      w.B(a, fl + 0.42, z + s * 0.06, b, fl + 0.64, z + s * 0.072, 'paint', band);
      w.B(a, fl + 2.05, z + s * 0.06, b, fl + 2.13, z + s * 0.072, 'paint', band);
      const n = Math.max(1, Math.round((b - a) / 1.5)), pw = (b - a) / n;
      for (let i = 0; i <= n; i++) w.B(Math.max(a, a + i * pw - 0.07), fl + 0.92, z - 0.06, Math.min(b, a + i * pw + 0.07), fl + 1.86, z + 0.06, 'paint', body);
      for (let i = 0; i < n; i++) if (R() < 0.6) {   // intact pane (solid), otherwise smashed out
        G.glass(a + i * pw + 0.07, fl + 0.92, z - 0.02, a + (i + 1) * pw - 0.07, fl + 1.86, z + 0.02);
        w.B(a + i * pw + 0.07, fl + 0.92, z - 0.03, a + (i + 1) * pw - 0.07, fl + 1.86, z + 0.03, 'paint', { visible: false, surface: 'glass' });
      }
    }
    doors.forEach((d, i) => {
      w.B(d - 1.0, fl + 2.1, z - 0.06, d + 1.0, top, z + 0.06, 'paint', body);
      G.dec('tr_strip', d, fl + 2.26, z - s * 0.06, sideName === 's' ? 'n' : 's', 1.8, 0.22);
      if (closed.includes(i)) {
        for (const k of [-1, 1]) { w.B(d + k * 0.02, fl, z - 0.04, d + k * 1.0, fl + 2.1, z + 0.04, 'paint', { color: '#a4a8a2', surface: 'metal' }); G.glass(d + k * 0.22, fl + 1.05, z - 0.05, d + k * 0.8, fl + 1.85, z + 0.05); w.B(d + k * 0.02, fl + 0.42, z + s * 0.04, d + k * 1.0, fl + 0.64, z + s * 0.05, 'paint', band); }
      } else for (const k of [-1, 1]) w.B(d + k * 0.86, fl, z - 0.045, d + k * 1.0, fl + 2.1, z + 0.045, 'paint', { collide: false, color: '#a4a8a2' });   // retracted leaves
    });
    G.dec('tr_line', doors[0] + 2.4, fl + 0.53, z + s * 0.075, sideName, 1.5); G.dec('tr_num', x1 - 1.6, fl + 0.22, z + s * 0.062, sideName, 1.1);
    if (R() < 0.7) G.dec(R() < 0.5 ? 'g_graf1' : 'g_graf2', x0 + L * (0.3 + R() * 0.4), fl + 0.5, z + s * 0.076, sideName, 2.4);
    G.dec('g_rust', x0 + L * R(), fl + 1.2, z + s * 0.064, sideName, 0.9, 2.3);
  };
  side(z1, 1, o.closedS || [], 's'); side(z0, -1, o.closedN || [], 'n');
  for (const [x, cab, f] of [[x0, o.cab === 'w', 'w'], [x1, o.cab === 'e', 'e']]) {
    const s = f === 'w' ? -1 : 1;
    if (cab) {       // driver's end: solid front with windscreen, destination blind and lamps
      w.B(x - 0.06, fl, z0, x + 0.06, fl + 1.0, z1, 'paint', body); w.B(x - 0.06, fl + 1.9, z0, x + 0.06, top, z1, 'paint', body);
      for (const zz of [z0, zc - 0.08, z1 - 0.16]) w.B(x - 0.06, fl + 1.0, zz, x + 0.06, fl + 1.9, zz + 0.16, 'paint', body);
      G.glass(x - 0.02, fl + 1.0, z0 + 0.16, x + 0.02, fl + 1.9, z1 - 0.16); w.B(x - 0.03, fl + 1.0, z0 + 0.16, x + 0.03, fl + 1.9, z1 - 0.16, 'paint', { visible: false, surface: 'glass' });
      w.B(x + s * 0.06, fl + 0.42, z0, x + s * 0.072, fl + 0.64, z1, 'paint', band);
      G.dec('tr_dest', x + s * 0.062, fl + 2.14, zc, f, 1.3, 0.32, { glow: 0.9 });
      for (const zz of [z0 + 0.5, z1 - 0.5]) w.B(x + s * 0.06, fl + 0.12, zz - 0.14, x + s * 0.075, fl + 0.3, zz + 0.14, 'paint', { collide: false, color: '#d8d4b8' });
      // cab partition with a door-width opening
      const px = x - s * 1.5;
      w.B(px - 0.04, fl, z0, px + 0.04, top, zc - 0.5, 'paint', body); w.B(px - 0.04, fl, zc + 0.5, px + 0.04, top, z1, 'paint', body); w.B(px - 0.04, fl + 2.05, zc - 0.5, px + 0.04, top, zc + 0.5, 'paint', body);
      w.C(x - s * 0.55, fl, z0 + 0.9, 0.7, 0.95, 1.2, 'paint', { color: '#3a4046', noNav: true });   // driver's desk
    } else {         // gangway end
      w.B(x - 0.06, fl, z0, x + 0.06, top, z0 + 1.0, 'paint', body); w.B(x - 0.06, fl, z1 - 1.0, x + 0.06, top, z1, 'paint', body); w.B(x - 0.06, fl + 2.1, z0, x + 0.06, top, z1, 'paint', body);
    }
  }
  // bench seats along both sides (step-over height), grab rails, hanging adverts
  const seatSegs = spans(x0 + (o.cab === 'w' ? 1.7 : 0.3), x1 - (o.cab === 'e' ? 1.7 : 0.3), doors.map((d) => [d - 1.25, d + 1.25]));
  seatSegs.forEach(([a, b], i) => {
    for (const [za, zb, zk] of [[z1 - 0.62, z1 - 0.08, z1 - 0.14], [z0 + 0.08, z0 + 0.62, z0 + 0.14]]) {
      w.B(a, fl, za, b, fl + 0.45, zb, 'paint', { color: i % 2 ? '#3a5a6a' : '#2a6a5a', noNav: true });
      w.B(a, fl + 0.45, zk - 0.04, b, fl + 0.9, zk + 0.04, 'paint', { collide: false, color: i % 2 ? '#34525f' : '#265f52' });
    }
    if (i === 0) G.dec('tr_seat', (a + b) / 2, fl + 1.38, z1 - 0.065, 'n', 0.5);
  });
  for (const z of [z0 + 0.55, z1 - 0.55]) w.B(x0 + 0.2, fl + 1.9, z - 0.02, x1 - 0.2, fl + 1.94, z + 0.02, 'metal', NC);
  for (let x = x0 + 2.6; x < x1 - 2; x += 3.4) G.dec2(['p_ad3', 'p_ad1', 'p_ad2'][Math.floor(R() * 3)], x, fl + 2.12, zc, 'z', 0.7, 0.5, 0.01);
  for (let i = 0; i < 3; i++) K.litter(x0 + 2 + R() * (L - 4), zc + (R() - 0.5) * 1.2, 1.3, fl, R() * 6);
  const lamps = o.lamps || [];
  for (let i = 0, x = x0 + 2.6; x < x1 - 1; x += (L - 5.2) / 3, i++) K.lamp(x, top, zc, false, lamps[i] || 'off');
}

// ============================================================ runtime: underground light, nav, bots, extracts
export class MetroRuntime {
  constructor(w, M) {
    this.w = w; this.M = M; this.game = null;
    this.lamps = [];          // lit underground lamp positions (point-light candidates)
    this.navMasks = [];
    this.ugPois = [];
    this.ugNav = null;
    this.ugK = 0; this.t = 0; this.lightT = 0;
    this.pool = [];
  }

  /** Underground nav grid: same rule as NavGrid, evaluated at platform level; street cells closed. */
  buildUgNav(game) {
    const phys = game.phys, Y = UG;
    const proxy = { near: (x, z, r) => phys.near(x, z, r).map((b) => ({ y0: b.y0 - Y, y1: b.y1 - Y, noNav: b.noNav })) };
    const nav = new NavGrid(proxy, (this.w.half || M_HALF) + 4, 1);
    for (let k = 0; k < nav.walk.length; k++) {
      if (!nav.walk[k]) continue;
      const c = nav.center(k);
      if (metroHeight(c.x, c.z) > -4.8) nav.walk[k] = 0;
    }
    return nav;
  }

  /** Street nav: close the stairway / crater / collapse holes; re-open street cells above underground locked rooms. */
  fixStreetNav(game) {
    const nav = game.nav, phys = game.phys;
    if (!nav?.walk) return;
    const { res, half, n } = nav, tmp = [];
    const cells = (r, fn) => {
      const i0 = Math.max(0, Math.floor((r.x0 + half) / res)), i1 = Math.min(n - 1, Math.floor((r.x1 + half) / res));
      const j0 = Math.max(0, Math.floor((r.z0 + half) / res)), j1 = Math.min(n - 1, Math.floor((r.z1 + half) / res));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * n + i, -half + (i + 0.5) * res, -half + (j + 0.5) * res);
    };
    for (const room of this.w.lockedRooms || []) {
      if (room.y0 > -1) continue;
      const r = room.rect;
      cells({ x0: r.x0 - 1.5, z0: r.z0 - 1.5, x1: r.x1 + 1.5, z1: r.z1 + 1.5 }, (k, x, z) => {
        let ok = 1;
        for (const b of phys.near(x, z, res * 0.5 + 0.45, tmp)) { if (b.noNav) continue; if (b.y1 > 0.32 && b.y0 < 1.7) { ok = 0; break; } }
        nav.walk[k] = ok;
      });
    }
    for (const r of this.navMasks) cells(r, (k) => { nav.walk[k] = 0; });
  }

  /** Spawn the underground population on the underground nav (manager proxy with its own nav). */
  spawnUnderground(game, sp) {
    const mgr = game.bots;
    if (!mgr) return;
    if (!this.ugNav || this.ugNavFor !== game.phys) { this.ugNav = this.buildUgNav(game); this.ugNavFor = game.phys; }
    const sub = Object.create(mgr);
    sub.nav = this.ugNav;
    const pois = this.ugPois;
    sub.patrolPoints = (bot) => (bot.home.camp ? [bot.home, ...pois.filter((p) => Math.hypot(p.x - bot.home.x, p.z - bot.home.z) < 22)] : pois);
    const put = (kind, x, z, home) => {
      const k = this.ugNav.nearestWalkable(x, z, 6);
      if (k < 0) return null;
      const c = this.ugNav.center(k);
      const b = new Bot(sub, kind, c.x, c.z, home || { x: c.x, z: c.z });
      b.pos.y = metroHeight(c.x, c.z) + 0.05; b.vel.set(0, 0, 0);
      b.m.root.position.copy(b.pos);
      b.underground = true;
      mgr.bots.push(b);
      return b;
    };
    const far = shuffle(pois.filter((p) => Math.hypot(p.x - sp.x, p.z - sp.z) > 30));
    const nDrift = 4 + Math.floor(Math.random() * 3);
    for (let i = 0; i < nDrift && i < far.length; i++) put('drifter', far[i].x + rand(-2, 2), far[i].z + rand(-2, 2));
    // the ticket-hall camp: boss + guards (not every raid)
    if (Math.random() < 0.55) {
      const home = { x: -8, z: -21, camp: true };
      const boss = put('boss', -8, -21, home);
      if (boss) { put('guard', -12, -19, home); put('guard', -3, -22, home); }
      this.bossSpawned = !!boss;
    } else this.bossSpawned = false;
    if (Math.random() < 0.6) put('mercenary', 70, 0);
  }

  // ---------------- raid lifecycle
  start(game, sp) {
    this.game = game; this.t = 0; this.ugK = 0;
    this.hemiTouched = this.ugTouched = this.envTouched = false;
    this.fixStreetNav(game);
    this.spawnUnderground(game, sp);
    if (this.bossSpawned && !game.storyRun) setTimeout(() => { if (game.state === 'raid' && Math.random() < 0.5) game.hud?.toast('情報：地下駅の改札付近で武装集団の目撃情報あり', 'warn'); }, 5600);
    const defs = this.w.extracts;
    const normal = defs.filter((e) => !e.cond);
    const farOf = (list) => shuffle(list.filter((e) => Math.hypot(e.x - sp.x, e.z - sp.z) > 50));
    const under = farOf(normal.filter((e) => e.under)), street = farOf(normal.filter((e) => !e.under));
    const pick = [...street.slice(0, 2), ...under.slice(0, 1)];
    for (const e of farOf(normal)) if (pick.length < 3 && !pick.includes(e)) pick.push(e);
    const cond = defs.filter((e) => e.cond).map((e) => ({ ...e, open: false }));
    return [...pick.map((e) => ({ ...e, open: true })), ...cond];
  }

  interact() { return ''; }

  ensurePool() {
    if (this.pool.length) return;
    for (let i = 0; i < 6; i++) {
      const l = new THREE.PointLight('#dcecff', 0, 15, 1.5);
      l.position.set(0, -50, 0);
      this.w.objects.add(l);
      this.pool.push(l);
    }
  }

  update(dt) {
    const g = this.game;
    if (!g || (g.state !== 'raid' && g.state !== 'dying')) return;
    this.t += dt;
    const cam = g.camera.position;
    // underground darkness: dim the sky light when the camera is below the slab
    const under = isUnderground(cam.x, cam.z, cam.y);
    this.ugK = damp(this.ugK, under ? 1 : 0, 3, dt);
    const hemi = g.weather?.findHemi?.(), W = g.weather?.cur;
    if (hemi && W) {
      const base = W.rain ? hemi.intensity : W.hemi;
      if (this.ugK > 0.005 || this.hemiTouched) { hemi.intensity = base * lerp(1, 0.16, this.ugK); this.hemiTouched = this.ugK > 0.005; }
    }
    // the sun and the (image based) environment light do not reach below the slab either
    const sun = this.w.sun;
    if (sun && W) { if (this.sunBase == null || !this.ugTouched) this.sunBase = sun.intensity; if (this.ugK > 0.005 || this.ugTouched) { sun.intensity = this.sunBase * lerp(1, 0.15, this.ugK); this.ugTouched = this.ugK > 0.005; } }
    if (g.scene && this.envBase == null) this.envBase = g.scene.environmentIntensity ?? 1;
    if (g.scene && (this.ugK > 0.005 || this.envTouched)) { if (!this.envTouched) this.envBase = g.scene.environmentIntensity ?? 1; g.scene.environmentIntensity = this.envBase * lerp(1, 0.24, this.ugK); this.envTouched = this.ugK > 0.005; }
    if (this.ugK > 0.01 && g.weather?.active) g.renderer.toneMappingExposure *= lerp(1, 0.92, this.ugK);
    // flickering tubes
    // a tired tube: steady for seconds, then a short stutter (never a single dark frame out of nowhere: that reads as a rendering fault)
    const fb = this.t * 0.31, ft = (fb - Math.floor(fb)) / 0.31, long = Math.sin(Math.floor(fb) * 12.9898) * 43758.5453, fl = 0.35 + 0.55 * (long - Math.floor(long));
    const want = ft < fl ? 0.45 + 0.55 * Math.max(0, Math.sin(ft * 34)) * (ft / fl) : 1; this.flkK = lerp(this.flkK ?? 1, want, Math.min(1, dt * 26)); const flkK = this.flkK;
    this.M.lampFlk.emissiveIntensity = 1.4 * flkK;
    // point-light pool follows the lamps nearest to the camera (only near the underground)
    this.lightT -= dt;
    if (this.lightT <= 0) {
      this.lightT = 0.25;
      // underground lamps only count while the camera is below / at street level, lit rooms above ground while it is not deep down
      const near = this.lamps.filter((l) => (l.y < -0.5 ? cam.y < 1.5 : cam.y > -2.5))
        .map((l) => ({ l, d: (l.x - cam.x) ** 2 + (l.z - cam.z) ** 2 + ((l.y - cam.y) * 2) ** 2 })).sort((a, b) => a.d - b.d).slice(0, this.pool.length);
      this.pool.forEach((p, i) => {
        const e = near[i];
        if (e && e.d < 60 * 60) { p.position.set(e.l.x, e.l.y, e.l.z); p.userData.flk = e.l.flk; p.userData.on = true; } else { p.userData.on = false; p.position.y = -50; }
      });
    }
    for (const p of this.pool) p.intensity = p.userData.on ? (p.userData.flk ? 7 * flkK : 7) : 0;
  }
}

// ============================================================ guard posts (upper floors / roofs, src/guard-posts.js)
{
  const N = PI, S = 0, E = PI / 2, W = -PI / 2;
  POSTS.metro = [
    { x: 38, y: 4 * FH, z: -36, yaw: W, to: { x: 38, z: -44 }, kind: 'guard', p: 0.55, arc: 0.7 },   // hotel roof
    { x: 33, y: 3 * FH, z: -30, yaw: W, kind: 'drifter', p: 0.5 },                                  // hotel 4F
    { x: 29.2, y: 2 * FH, z: -43, yaw: W, kind: 'drifter', p: 0.4, arc: 1.0 },                      // hotel 3F balcony (over the plaza)
    { x: -36, y: 3 * FH, z: -50, yaw: S, kind: 'drifter', p: 0.45, arc: 1.0 },                      // mixed-use block roof
    { x: -33, y: FH, z: -53.5, yaw: E, kind: 'drifter', p: 0.45 },                                   // mixed-use block 2F
    { x: 24, y: 3 * FH, z: 28, yaw: N, kind: 'drifter', p: 0.5, arc: 1.0 },                         // apartments roof
    { x: 22, y: 2 * FH, z: 30, yaw: N, kind: 'drifter', p: 0.4 },                                    // apartments 3F
    { x: 66, y: 3.2, z: -50, yaw: N, to: { x: 79, z: -50 }, kind: 'drifter', p: 0.6 },               // parking deck 2
    { x: 66, y: 6.4, z: -48, yaw: S, kind: 'guard', p: 0.5, arc: 1.1 },                              // parking roof
    { x: 80, y: FH, z: -30, yaw: S, kind: 'drifter', p: 0.45 },                                      // maintenance office 2F
    { x: 46.2, y: 4.6, z: -5, yaw: W, to: { x: 46.2, z: 5 }, kind: 'drifter', p: 0.45, arc: 1.2 },   // footbridge over the avenue
    { x: 72, y: 3.2, z: 41.4, yaw: N, to: { x: 81, z: 41.4 }, kind: 'drifter', p: 0.45 },            // warehouse mezzanine
    { x: 33, y: FH, z: -59, yaw: N, kind: 'drifter', p: 0.4 },                                       // izakaya 2F
  ];
}

// ============================================================ tactical map data (src/map.js)
export const MAP_VIEW = {
  title: 'KIRIGASAKI OLD TOWN — TACTICAL MAP',
  underground: true,
  grid: { start: -90, step: 30, count: 6 },
  areas: [
    ['駅前広場', 0, -38], ['大通り', -26, 0], ['雑居ビル', -38, -54], ['質屋・食堂', -6, -55], ['ホテル', 38, -36], ['整備事務所', 74, -24],
    ['立体駐車場', 74, -52], ['寺・墓地', -74, -44], ['崩落孔', -61, -14], ['市場', -29, 32], ['集合住宅', 18, 34], ['倉庫', 73, 31],
    ['銭湯', -74, 31], ['ゲームセンター', 41, 29], ['交番', -36, -20], ['飲み屋横丁', 37, -58], ['商店街', -4, 33], ['稲荷', 7.5, 17], ['歩道橋', 46, 3],
  ],
  roads: [[-90, -8, 90, 8], [-54, -90, -48, 90], [50, -90, 56, 90], [-90, -72, 90, -66], [-90, 50, 90, 56]],
  /** Underground outline (dashed) + access markers. mv = MapView. */
  drawExtra(c, mv, game) {
    const rx = (x) => mv.wx(x), rz = (z) => mv.wz(z);
    c.save();
    c.strokeStyle = 'rgba(120,170,200,0.8)'; c.lineWidth = 1.4; c.setLineDash([5, 4]);
    for (const r of UG_LIST) c.strokeRect(rx(r.x0), rz(r.z0), rx(r.x1) - rx(r.x0), rz(r.z1) - rz(r.z0));
    c.setLineDash([]);
    c.fillStyle = 'rgba(200,160,32,0.28)';
    for (const r of [RAMP, COLLAPSE]) c.fillRect(rx(r.x0), rz(r.z0), rx(r.x1) - rx(r.x0), rz(r.z1) - rz(r.z0));
    c.font = '600 11px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
    const marks = [[0, -30, '地下鉄入口 A1'], [18, 14, '地下鉄入口 A2'], [-30, 14, '地下鉄入口 A3'], [34, -30, 'ホテル地下連絡口 B1'], [80, -24, '保守階段'], [-61, -14, '崩落スロープ'], [32, -5, '瓦礫']];
    for (const [x, z, t] of marks) {
      const px = rx(x), pz = rz(z);
      c.fillStyle = 'rgba(0,0,0,0.7)'; c.beginPath(); c.arc(px, pz, 7, 0, PI * 2); c.fill();
      c.strokeStyle = '#78aac8'; c.lineWidth = 1.5; c.beginPath(); c.arc(px, pz, 7, 0, PI * 2); c.stroke();
      c.fillStyle = '#9cc8e0'; c.beginPath(); c.moveTo(px - 3.5, pz - 2); c.lineTo(px + 3.5, pz - 2); c.lineTo(px, pz + 3.5); c.closePath(); c.fill();
      mv.label(c, t, px + 10, pz + 4, '#a8d0e4');
    }
    mv.label(c, '地下：改札・ホーム・トンネル（点線）', rx(-30), rz(16.5), '#8fb8d0');
    c.restore();
  },
};
