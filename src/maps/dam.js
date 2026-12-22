// ============================================================
// GREYZONE — 灰沢ダム / HAISAWA DAM (fifth map).
// A concrete gravity dam and its hydro station in a wooded mountain valley, 260 m square.
// North (−z) is downstream, the reservoir is south (+z); the dam axis runs along x at z 36…44.
//  • Crest (y 36): crest road, spillway bridge, hoist deck (y 43), the two towers, the management
//    office on the west abutment, the east plaza and the upper east road to the rock shed.
//  • Inside the dam: upper gallery (y 20) and lower gallery (y 4) between the towers, two adits to
//    the toe, the gauge room. East tower = stairs, west tower = lift (needs station power).
//  • Valley floor (y 0…2): stilling basin, river, bridge, powerhouse (turbine hall, control room,
//    basement), switchyard, materials yard. West bank terrace (y 14): staff housing + old school.
//  • Reservoir (surface y 31, drawn down): intake tower, boathouse + floating pier, the old road.
// Files: this one = keys, ambience, runtime, map data; dam-terrain.js = height field, ground, water;
//        dam-kit.js = materials + merged meshes + vegetation; dam-body.js = the dam; dam-power.js =
//        powerhouse, penstock, switchyard, bridge; dam-village.js = office, housing, shrine, roads.
//
// How it fits the engine
//  • The ground is ONE height field (terrain.js profile). Players and bots are created at y 0 and
//    lifted to the ground, so every surface bots walk on (crest, roads, terraces) is terrain.
//  • Spaces below the surface (galleries, shafts, powerhouse basement): the physics ground is low
//    there and boxes close the top. The dam face is a shell of 1 m steps under one smooth mesh.
//  • The engine has no slope limit: DamRuntime slows / stops the player on steep ground and keeps
//    him out of the deep reservoir. Stair strips (dam-terrain STAIRS) are walked as ramps.
//  • Ground nav: every cell is evaluated at its own ground level; steep cells, the river and the
//    lake are closed, stair strips forced open. The galleries have their own two NavGrids and crews.
// ============================================================
import * as THREE from 'three';
import { clamp, damp, lerp, rand, shuffle, glowTexture } from '../utils.js';
import { NavGrid } from '../physics.js';
import { Bot } from '../bots.js';
import { POSTS } from '../guard-posts.js';
import { registerSfx } from '../audio.js';
import { ITEMS, LOOT_TABLES } from '../items.js';
import { DamKit } from './dam-kit.js';
import {
  HALF, CREST, LAKE, GAL_LO, GAL_UP, BASE, DAM, SPILL, BASIN, PH, ROADS, STAIRS, PADS,
  damHeight, groundY, navLevel, slopeAt, inLake, inDamBody, onStairs, faceY, riverX, ensureGrids, buildGround, buildWater,
} from './dam-terrain.js';
import { buildDamBody, GAL, ADIT_X, LIFT, DECK, GAUGE, TOWER_E, TOWER_W, INTAKE } from './dam-body.js';
import { buildPower } from './dam-power.js';
import { buildVillage, scatterNature } from './dam-village.js';

export { damHeight };
const PI = Math.PI;

// ------------------------------------------------------------ keys of this map
export const DM_KEYS = {
  kc_dm_relay: {
    name: '継電器室カード〈青〉', short: '青カード', type: 'key', card: true, map: 'dam', tier: 1, w: 1, h: 1, uses: 10, price: 170000, buyMul: 2.2,
    opens: 'dm_relay', opensName: '開閉所 継電器室', area: '灰沢ダム', color: '#3a78c0',
    desc: '灰沢ダム・開閉所の継電器室に対応する認証カード〈下位〉。保守員の工具と、電力会社が置いていった備品がそのまま残っている。',
  },
  kc_dm_ops: {
    name: '操作室カード〈黄〉', short: '黄カード', type: 'key', card: true, map: 'dam', tier: 2, w: 1, h: 1, uses: 8, price: 520000, buyMul: 2.2,
    opens: 'dm_ops', opensName: '管理事務所2階 操作室', area: '灰沢ダム', color: '#d8b830',
    desc: '灰沢ダム管理事務所の2階にある操作室の認証カード〈中位〉。占拠した傭兵が、押収した武器と金庫を運び込んでいる。',
  },
  kc_dm_gauge: {
    name: '計測室カード〈赤〉', short: '赤カード', type: 'key', card: true, map: 'dam', tier: 3, w: 1, h: 1, uses: 5, price: 1550000, buyMul: 2.2,
    opens: 'dm_gauge', opensName: '下段監査廊 計測室', area: '灰沢ダム', color: '#c03030',
    desc: '堤体の最深部、下段監査廊のプラムライン計測室を開く最上位カード〈上位〉。誰にも見つからない場所として、最も値の張る品が隠されている。',
  },
  key_dm_boat: {
    name: '艇庫の鍵', short: '艇庫', type: 'key', map: 'dam', w: 1, h: 1, uses: 15, price: 52000, buyMul: 2.4,
    opens: 'dm_boat', opensName: '貯水池 艇庫', area: '灰沢ダム', color: '#6a8aa0',
    desc: '灰沢ダム・貯水池の西岸にある艇庫の鍵。巡視艇の備品と、湖から引き上げられた物がしまわれている。',
  },
  key_dm_203: {
    name: '職員宿舎203号室の鍵', short: '203号', type: 'key', map: 'dam', w: 1, h: 1, uses: 15, price: 61000, buyMul: 2.4,
    opens: 'dm_203', opensName: '職員宿舎A棟 203号室', area: '灰沢ダム', color: '#b0884a',
    desc: '灰沢ダム職員宿舎A棟2階、203号室の鍵。所長の部屋で、退去のときに持ち出せなかった私物が残る。',
  },
  key_dm_tool: {
    name: '発電所 工具庫の鍵', short: '工具庫', type: 'key', map: 'dam', w: 1, h: 1, uses: 15, price: 66000, buyMul: 2.4,
    opens: 'dm_tool', opensName: '発電所 工具庫', area: '灰沢ダム', color: '#8a8f6a',
    desc: '灰沢発電所の発電機室の奥にある工具庫の鍵。精密工具と予備部品、保守員の武器が入っている。',
  },
};
const DM_KEY_DROPS = {
  jacket: [['kc_dm_relay', 0.12], ['key_dm_203', 0.06], ['key_dm_boat', 0.05]],
  filing: [['kc_dm_relay', 0.3], ['kc_dm_ops', 0.06], ['key_dm_203', 0.05]],
  toolbox: [['kc_dm_relay', 0.06], ['key_dm_tool', 0.08], ['key_dm_boat', 0.05]],
  computer: [['kc_dm_ops', 0.07], ['kc_dm_gauge', 0.02]],
  safe: [['kc_dm_ops', 0.2], ['kc_dm_gauge', 0.05]],
};
for (const [id, d] of Object.entries(DM_KEYS)) if (!ITEMS[id]) ITEMS[id] = d;
for (const [table, list] of Object.entries(DM_KEY_DROPS)) {
  const t = LOOT_TABLES[table];
  if (t) for (const e of list) if (!t.items.some((x) => x[0] === e[0])) t.items.push(e);
}

// ------------------------------------------------------------ ambience
registerSfx('dm_roar', {    // spillway water falling into the basin (overlapping 3 s layers = a steady roar)
  prio: 1, reverb: 0.3, gain: 0.8, vary: 0.04, ref: 34,
  fn(v, t, p) { v.nb(t, { type: 'lowpass', f: 420 * p, q: 0.4, a: 1.0, d: 2.4, g: 0.5 }); v.nb(t + 0.3, { f: 1500 * p, q: 0.5, a: 1.0, d: 2.2, g: 0.12 }); v.nb(t, { type: 'lowpass', f: 110, q: 0.7, a: 0.8, d: 2.6, g: 0.4 }); },
});
registerSfx('dm_river', {   // the river over stones
  prio: 1, reverb: 0.2, gain: 0.5, vary: 0.1, ref: 12,
  fn(v, t, p) { v.nb(t, { f: 1100 * p, q: 0.6, a: 0.9, d: 2.0, g: 0.2 }); v.nb(t + 0.4, { f: 2600 * p, q: 0.8, a: 0.7, d: 1.6, g: 0.07 }); },
});
registerSfx('dm_hum', {     // transformers / generator hall: 50 Hz and its harmonics
  prio: 1, reverb: 0.25, gain: 0.5, vary: 0.01, ref: 9,
  fn(v, t) { for (const [f, g] of [[100, 0.3], [200, 0.14], [300, 0.07], [50, 0.2]]) v.tone(t, { type: 'sine', f, a: 0.6, d: 2.6, g }); },
});
registerSfx('dm_bird', {    // a small bird in the cedars (two or three notes)
  prio: 1, reverb: 0.35, gain: 0.34, vary: 0.2, ref: 20,
  fn(v, t, p) { const n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) v.tone(t + i * 0.17, { type: 'sine', f: (3300 + (i % 2) * 700) * p, f2: (2700 + (i % 2) * 500) * p, a: 0.01, d: 0.12, g: 0.14 }); },
});
registerSfx('dm_crow', {    // a crow somewhere up the valley
  prio: 1, reverb: 0.4, gain: 0.36, vary: 0.1, ref: 30,
  fn(v, t, p) { for (let i = 0; i < 2; i++) { v.tone(t + i * 0.5, { type: 'sawtooth', f: 620 * p, f2: 470 * p, a: 0.03, d: 0.3, g: 0.12 }); v.nb(t + i * 0.5, { f: 1400 * p, q: 3, a: 0.03, d: 0.28, g: 0.1 }); } },
});
registerSfx('dm_gust', {    // wind through the trees
  prio: 1, reverb: 0.2, gain: 0.5, vary: 0.15, ref: 26,
  fn(v, t, p) { v.nb(t, { f: 600 * p, f2: 1300 * p, q: 0.5, a: 1.6, d: 2.6, g: 0.2 }); },
});
registerSfx('dm_drip', {    // seepage dripping in the gallery
  prio: 1, reverb: 0.7, gain: 0.5, vary: 0.2, ref: 6,
  fn(v, t, p) { v.tone(t, { type: 'sine', f: 1800 * p, f2: 900 * p, a: 0.002, d: 0.09, g: 0.2 }); v.tone(t + 0.05, { type: 'sine', f: 2500 * p, f2: 1300 * p, a: 0.002, d: 0.06, g: 0.08 }); },
});
registerSfx('dm_siren', {   // discharge warning siren (motor siren: slow rise and fall)
  prio: 3, reverb: 0.45, gain: 0.9, vary: 0, ref: 70,
  fn(v, t) { for (const [m, g] of [[1, 0.3], [1.5, 0.12], [2, 0.08]]) { v.tone(t, { type: 'sawtooth', f: 250 * m, f2: 560 * m, a: 1.2, d: 2.2, g }); v.tone(t + 3.2, { type: 'sawtooth', f: 560 * m, f2: 260 * m, a: 0.3, d: 2.8, g: g * 0.9 }); } },
});
registerSfx('dm_lift', {    // lift motor + rattling car
  prio: 2, reverb: 0.4, gain: 0.6, vary: 0.02, ref: 7,
  fn(v, t) { v.tone(t, { type: 'sawtooth', f: 58, a: 0.2, d: 1.2, g: 0.2 }); v.nb(t, { f: 320, q: 2, a: 0.2, d: 1.2, g: 0.16 }); v.nb(t + 0.5, { f: 2200, q: 6, a: 0.01, d: 0.08, g: 0.1 }); },
});
registerSfx('dm_clunk', {   // lift doors / breaker thrown
  prio: 2, reverb: 0.4, gain: 0.8, vary: 0.05, ref: 7,
  fn(v, t) { v.nb(t, { type: 'lowpass', f: 500, a: 0.004, d: 0.18, g: 0.5 }); v.tone(t, { type: 'square', f: 90, f2: 50, a: 0.004, d: 0.2, g: 0.3 }); v.tone(t + 0.2, { type: 'sine', f: 880, a: 0.005, d: 0.5, g: 0.1 }); },
});

const SWITCH_TIME = 5;      // station power / gate panel (seconds, must stay close)
const SIREN_TIME = 40;      // discharge starts this long after the gate order
const LIFT_SPEED = 2.6;

// ============================================================ build
export function buildDam(w) {
  ensureGrids();
  const K = new DamKit(w);
  const rt = new DamRuntime(w, K);
  w.half = HALF;
  w.rt = rt;
  w.mapView = MAP_VIEW;
  w.dm = { K };

  buildGround(w, K);
  buildWater(w, K);
  buildDamBody(w, K);
  buildPower(w, K, rt);
  buildVillage(w, K, rt);
  scatterNature(w, K);
  rt.buildLift();
  rt.buildDynamic();
  K.finish();

  w.extracts = [
    { name: '西の県道', x: -126.5, z: 40, r: 3.5 },
    { name: '下流の林道', x: -40.4, z: -126.5, r: 3.5 },
    { name: '東の覆道', x: 127, z: -108, r: 3.5 },
    { name: '貯水池の旧道', x: 80.5, z: 126.5, r: 3.2 },
    { name: '放流に乗る作業艇', x: -3.0, z: -69, r: 3.2, cond: 'flood', noLamp: true },
  ];
  const SP = [
    ['西の県道', -122, 41], ['貯水池の西岸', -81, 108], ['貯水池の旧道', 79, 112], ['東の覆道', 120, -103], ['上の東道路', 108, -6],
    ['下流の林道', -41, -121], ['開閉所の北', 52, -124], ['西道路の中腹', -119, -50], ['神社', -92, -116], ['資材置き場', -40, -30],
  ];
  w.playerSpawns = SP.map(([name, x, z]) => ({ name, x, z, yaw: Math.atan2(x, z) }));
  w.pois.push(
    // crest, admin, east plaza
    { x: -60, z: 40 }, { x: -30, z: 40 }, { x: 0, z: 40 }, { x: 30, z: 40 }, { x: 60, z: 40 }, { x: -84, z: 40 }, { x: -96, z: 33.5 }, { x: -112, z: 44.5 }, { x: -80, z: 54 }, { x: 80, z: 36 }, { x: 86, z: 48 },
    // west road, housing terrace, shrine
    { x: -120, z: 2 }, { x: -119, z: -40 }, { x: -113, z: -84 }, { x: -92, z: -66 }, { x: -70, z: -78 }, { x: -70, z: -48 }, { x: -90, z: -33.5 }, { x: -92, z: -114 }, { x: -70, z: -103 },
    // valley floor (west bank, toe, east bank, powerhouse yard, switchyard)
    { x: -42, z: -100 }, { x: -34, z: -66 }, { x: -40, z: -40 }, { x: -30, z: -16 }, { x: -24, z: 2 }, { x: 24, z: 2 }, { x: 20, z: -24 }, { x: 14, z: -46 }, { x: 10, z: -66 }, { x: 16, z: -84 },
    { x: 40, z: -48 }, { x: 34, z: -60 }, { x: 46, z: -70 }, { x: 40, z: -84 }, { x: 34, z: -100 }, { x: 60, z: -112 }, { x: 66, z: -92 },
    // upper east road, valve house, lake shores
    { x: 104, z: 20 }, { x: 109, z: -22 }, { x: 106, z: -60 }, { x: 112, z: -86 }, { x: 122, z: -104 }, { x: 81, z: 62 }, { x: 79, z: 100 }, { x: -76, z: 80 }, { x: -81, z: 108 },
  );
  w.botSpawns.push({ x: 18, z: -50, kind: 'guard' }, { x: -90, z: 44, kind: 'guard' }, { x: 40, z: -89, kind: 'guard' }, { x: 6, z: 40, kind: 'guard' }, { x: -70, z: -66, kind: 'guard' }, { x: 82, z: 41, kind: 'guard' });
}

// ============================================================ runtime
const _S = { x: 0, z: 0, s: 0 }, _v = new THREE.Vector3();
const EMPTY = [];

export class DamRuntime {
  constructor(w, K) {
    this.w = w; this.K = K; this.game = null;
    this.navMasks = [];          // cells the ground nav must not use (floor openings) — filled by the builders
    this.subNavs = null;
    this.prev = new THREE.Vector3(); this.hasPrev = false;
    this.t = 0; this.lowK = 0;
    this.lift = null; this.power = false; this.flood = 'idle';
    this.amb = { roar: 0, hum: 0, river: 0, misc: 6, drip: 3, siren: 0 };
  }

  // ---------------------------------------------------------------- build-time dynamic pieces (all created once: no light / material churn in a raid)
  buildLift() {
    const w = this.w, K = this.K, M = K.M, { x0, x1, z0, z1 } = LIFT;
    const G = new THREE.Group();
    const mk = (sx, sy, sz, x, y, z, color) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), M.liftMat || (M.liftMat = new THREE.MeshStandardMaterial({ color: '#8d9a94', roughness: 0.6, metalness: 0.4 }))); m.position.set(x, y, z); m.castShadow = false; m.receiveShadow = true; if (color) m.userData.c = color; G.add(m); return m; };
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, wd = x1 - x0, dp = z1 - z0;
    mk(wd, 0.16, dp, 0, -0.08, 0); mk(wd, 0.1, dp, 0, 2.35, 0);
    mk(0.08, 2.3, dp, -wd / 2 + 0.04, 1.15, 0); mk(wd, 2.3, 0.08, 0, 1.15, -dp / 2 + 0.04); mk(wd, 2.3, 0.08, 0, 1.15, dp / 2 - 0.04);
    const lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2b0').multiplyScalar(1.6), toneMapped: false });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 0.8), lampM); lamp.position.set(0, 2.28, 0); G.add(lamp);
    const gate = mk(0.06, 2.2, dp - 0.1, wd / 2 - 0.03, 1.1, 0);
    G.position.set(cx, CREST, cz); w.objects.add(G);
    const B = (ax0, ay0, az0, ax1, ay1, az1, o) => w.phys.addBox(ax0, ay0, az0, ax1, ay1, az1, 'metal', o);
    const Y = CREST;
    const parts = [   // [box, dy0, dy1]
      [B(x0, Y - 0.16, z0, x1, Y, z1), -0.16, 0], [B(x0, Y + 2.3, z0, x1, Y + 2.4, z1), 2.3, 2.4],
      [B(x0, Y, z0, x0 + 0.08, Y + 2.3, z1), 0, 2.3], [B(x0, Y, z0, x1, Y + 2.3, z0 + 0.08), 0, 2.3], [B(x0, Y, z1 - 0.08, x1, Y + 2.3, z1), 0, 2.3],
    ];
    const gateBox = B(x1 - 0.08, -99, z0, x1, -99, z1);
    const doors = LIFT.stops.map((y) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, dp), M.liftMat); m.position.set(x1 + 0.05, y + 1.1, cz); w.objects.add(m);
      return { y, m, box: B(x1 + 0.02, y, z0, x1 + 0.1, y + 2.2, z1, { noNav: true }) };
    });
    this.lift = { G, parts, gate, gateBox, doors, y: Y, target: Y, moving: false, sndT: 0, cx, cz };
    // a light inside the car (created once; follows the car)
    const L = new THREE.PointLight('#ffe2b0', 0, 7, 2); L.position.set(0, 2.0, 0); L.castShadow = false; G.add(L); this.lift.light = L;
  }

  buildDynamic() {
    const w = this.w, K = this.K;
    // mist at the foot of the spillway (sprites, fixed count)
    this.mist = [];
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Sprite(K.M.mist.clone()); s.material.map = glowTexture();
      s.position.set(-8 + i * 2.7, 0.5 + (i % 3), 9 - (i % 2) * 4); s.scale.setScalar(12 + (i % 3) * 5); s.userData.ph = i * 1.7; s.userData.base = s.position.clone();
      w.objects.add(s); this.mist.push(s);
    }
    // outdoor lamp pool: three lights that sit on the street lamps nearest to the camera when it is dark
    this.lampPool = [];
    for (let i = 0; i < 3; i++) { const L = new THREE.PointLight('#ffdcae', 0, 22, 1.7); L.position.set(0, -60, 0); L.castShadow = false; w.objects.add(L); this.lampPool.push({ L, lamp: null, k: 0 }); }
    // indicator of the station power switch + gate panel (own tiny materials: colour changes are uniform updates)
    this.ind = {};
    for (const [key, p] of [['power', w.dmPower], ['gate', w.dmGatePanel]]) {
      if (!p) continue;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.05), new THREE.MeshBasicMaterial({ color: '#ff3020', toneMapped: false }));
      m.position.set(p.x, p.y + 0.55, p.z + (p.nz || 0) * 0.1 - (p.nz ? 0 : 0.62)); w.objects.add(m); this.ind[key] = m;
    }
  }

  // ---------------------------------------------------------------- navigation
  fixNav(game) {
    const nav = game.nav, phys = game.phys;
    if (!nav?.walk) return;
    const { res, half, n } = nav, tmp = [];
    const L = this._lv && this._lv.length === n * n ? this._lv : (this._lv = new Float32Array(n * n));
    if (this._lvFor !== nav) { for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) L[j * n + i] = navLevel(-half + (i + 0.5) * res, -half + (j + 0.5) * res); this._lvFor = nav; }
    const D = 1.6, inPH = (x, z) => x > PH.x0 - 1 && x < PH.x1 + 1 && z > PH.z0 - 1 && z < PH.z1 + 1;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, x = -half + (i + 0.5) * res, z = -half + (j + 0.5) * res, lv = L[k];
      let ok = 1;
      const stair = onStairs(x, z, 0);
      if (inDamBody(x, z) || inLake(x, z)) ok = 0;
      else if (z < -17.6 && lv < -0.85) ok = 0;                                   // river
      else if (x > BASIN.x0 - 0.5 && x < BASIN.x1 + 0.5 && z > BASIN.z0 && z < BASIN.z1) ok = 0;   // stilling basin
      else if (!stair && !inPH(x, z) && (slopeAt(x, z, _S).s > 0.8 || (i > 0 && Math.abs(L[k - 1] - lv) > D) || (i < n - 1 && Math.abs(L[k + 1] - lv) > D) || (j > 0 && Math.abs(L[k - n] - lv) > D) || (j < n - 1 && Math.abs(L[k + n] - lv) > D))) ok = 0;
      if (ok) for (const b of phys.near(x, z, res * 0.5 + 0.45, tmp)) { if (b.noNav) continue; if (b.y1 > lv + 0.32 && b.y0 < lv + 1.7) { ok = 0; break; } }
      nav.walk[k] = ok;
    }
    for (const r of this.navMasks) {
      const i0 = Math.max(0, Math.floor((r.x0 + half) / res)), i1 = Math.min(n - 1, Math.floor((r.x1 + half) / res));
      const j0 = Math.max(0, Math.floor((r.z0 + half) / res)), j1 = Math.min(n - 1, Math.floor((r.z1 + half) / res));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) nav.walk[j * n + i] = 0;
    }
  }

  /** NavGrid for one gallery level: only the cells inside `rects`, evaluated at height Y. */
  subNav(game, Y, rects) {
    const phys = game.phys, nav = new NavGrid({ near: () => EMPTY }, (this.w.half || HALF) + 4, 1), tmp = [];
    nav.walk.fill(0);
    for (const r of rects) for (let z = Math.floor(r.z0) + 0.5; z < r.z1; z++) for (let x = Math.floor(r.x0) + 0.5; x < r.x1; x++) {
      const k = nav.idx(x, z); if (k < 0) continue;
      let ok = 1;
      for (const b of phys.near(x, z, 0.3, tmp)) { if (b.noNav) continue; if (b.y1 > Y + 0.32 && b.y0 < Y + 1.7) { ok = 0; break; } }   // 2 m wide galleries: a tighter margin than the ground nav
      nav.walk[k] = ok;
    }
    return nav;
  }

  spawnCrew(game, nav, Y, pois, kinds) {
    const mgr = game.bots; if (!mgr) return;
    const sub = Object.create(mgr); sub.nav = nav; sub.patrolPoints = () => pois;
    const list = shuffle(pois.slice());
    kinds.forEach((kind, i) => {
      const p = list[i % list.length], k = nav.nearestWalkable(p.x, p.z, 4); if (k < 0) return;
      const c = nav.center(k), b = new Bot(sub, kind, c.x, c.z, { x: c.x, z: c.z });
      b.pos.y = Y + 0.05; b.vel.set(0, 0, 0); b.m.root.position.copy(b.pos); b.gallery = true;
      mgr.bots.push(b);
    });
  }

  // ---------------------------------------------------------------- raid lifecycle
  start(game, sp) {
    this.game = game; this.t = 0; this.lowK = 0; this.hasPrev = false; this.power = false; this.flood = 'idle'; this.floodT = 0; this.sw = null;
    this.hemiTouched = this.envTouched = false; this.drownT = 0; this.slideY = null;
    Object.assign(this.amb, { roar: 0, hum: 0, river: 0, misc: 5, drip: 3, siren: 0 });
    if (this.coverFor !== this.w.cover && this.w.cover && this.w.dmCover) { this.w.cover.push(...this.w.dmCover); this.coverFor = this.w.cover; }
    this.fixNav(game);
    if (!this.subNavs || this.subFor !== game.phys) {
      const g = GAL, adits = [-1, 1].map((s) => ({ x0: s * ADIT_X - 1, z0: 13.4, x1: s * ADIT_X + 1, z1: g.z0 }));
      this.subNavs = { up: this.subNav(game, GAL_UP, [g]), lo: this.subNav(game, GAL_LO, [g, ...adits]) };
      this.subFor = game.phys;
    }
    const upP = [-24, -10, 4, 18, 26].map((x) => ({ x, z: 33 })), loP = [-26, -12, 2, 16, 26].map((x) => ({ x, z: 33 })).concat([{ x: -ADIT_X, z: 22 }, { x: ADIT_X, z: 20 }]);
    this.spawnCrew(game, this.subNavs.up, GAL_UP, upP, Math.random() < 0.5 ? ['drifter', 'drifter'] : ['drifter', 'drifter', 'guard']);
    this.spawnCrew(game, this.subNavs.lo, GAL_LO, loP, Math.random() < 0.5 ? ['drifter', 'drifter', 'mercenary'] : ['drifter', 'drifter', 'drifter']);
    // lift: parked at the crest, doors closed until the station power is on
    const Lf = this.lift; Lf.y = Lf.target = CREST; Lf.moving = false; this.placeLift();
    for (const k of Object.keys(this.ind)) this.ind[k].material.color.set('#ff3020');
    this.setFlow(0);
    // extracts: three of the four ordinary ones (none right next to the spawn) + the boat that needs the discharge
    const defs = this.w.extracts, normal = defs.filter((e) => !e.cond);
    const far = shuffle(normal.filter((e) => Math.hypot(e.x - sp.x, e.z - sp.z) > 70));
    const pick = (far.length >= 3 ? far : shuffle(normal.slice())).slice(0, 3);
    this.exBoat = { ...defs.find((e) => e.cond === 'flood'), open: false, special: true, tag: '要放流', lockLabel: '要放流', desc: '巻上機室の放流操作盤を動かすと、放流に乗って下れる' };
    return [...pick.map((e) => ({ ...e, open: true })), this.exBoat];
  }

  /** Put the lift car (mesh + collision) at its current height and set the landing doors. */
  placeLift() {
    const Lf = this.lift; if (!Lf) return;
    Lf.G.position.y = Lf.y;
    for (const [b, d0, d1] of Lf.parts) { b.y0 = Lf.y + d0; b.y1 = Lf.y + d1; }
    const here = (y) => !Lf.moving && Math.abs(Lf.y - y) < 0.02 && this.power;
    Lf.gate.visible = Lf.moving || !this.power;
    if (Lf.gate.visible) { Lf.gateBox.y0 = Lf.y; Lf.gateBox.y1 = Lf.y + 2.2; } else { Lf.gateBox.y0 = Lf.gateBox.y1 = -99; }
    for (const d of Lf.doors) { const open = here(d.y); d.m.visible = !open; if (open) { d.box.y0 = d.box.y1 = -99; } else { d.box.y0 = d.y; d.box.y1 = d.y + 2.2; } }
    Lf.light.intensity = this.power ? 9 : 0;
  }

  /** Spillway veil / mist strength: 0 = seepage, 1 = discharge. */
  setFlow(k) {
    const M = this.K.M;
    M.flow.opacity = lerp(0.5, 1, k); this.flowK = k;
    if (this.floodMesh) this.floodMesh.visible = k > 0.5;
  }

  interact(game, press) {
    const g = this.game; if (!g) return '';
    const P = g.player, eye = P.eye || P.pos, w = this.w;
    const near = (p, r = 2.2) => p && Math.hypot(p.x - eye.x, (p.y ?? eye.y) - eye.y, p.z - eye.z) < r;
    const bar = (k) => `<span class="xr-bar"><i style="width:${(clamp(k, 0, 1) * 100).toFixed(0)}%"></i></span>`;
    // station power (powerhouse control room)
    if (near(w.dmPower)) {
      if (this.power) return '<span>所内電源 — 投入済み</span><em>（堤体の昇降機が使える）</em>';
      if (this.sw?.kind === 'power') return `<span class="dr-busy">所内電源を投入中…</span>${bar(this.sw.t / SWITCH_TIME)}<em>（離れると中断）</em>`;
      if (press) { this.sw = { kind: 'power', t: 0, at: w.dmPower }; g.audio.sfx('dm_clunk', { pos: _v.set(w.dmPower.x, w.dmPower.y, w.dmPower.z) }); }
      return `<kbd>F</kbd> 所内電源を投入する<em>（約${SWITCH_TIME}秒 → 堤体の昇降機が動く）</em>`;
    }
    // spillway gate panel (hoist deck cabin)
    if (near(w.dmGatePanel)) {
      if (this.flood === 'on') return '<span>放流中</span><em>（「放流に乗る作業艇」から下れる）</em>';
      if (this.flood === 'siren') return `<span class="dr-busy">放流警報 吹鳴中…</span>${bar(this.floodT / SIREN_TIME)}<em>（あと ${Math.ceil(SIREN_TIME - this.floodT)} 秒でゲートが開く）</em>`;
      if (this.sw?.kind === 'gate') return `<span class="dr-busy">放流操作盤を操作中…</span>${bar(this.sw.t / SWITCH_TIME)}<em>（離れると中断）</em>`;
      if (press) { this.sw = { kind: 'gate', t: 0, at: w.dmGatePanel }; g.audio.sfx('dm_clunk', { pos: _v.set(w.dmGatePanel.x, w.dmGatePanel.y, w.dmGatePanel.z) }); }
      return `<kbd>F</kbd> 放流操作を始める<em>（約${SWITCH_TIME}秒 → サイレンが${SIREN_TIME}秒鳴り、全域の敵に気付かれる → 作業艇で脱出できる）</em>`;
    }
    // lift: inside the car, or at a landing
    const Lf = this.lift;
    if (Lf && P.pos.x > TOWER_W.x0 && P.pos.x < TOWER_W.x1 && P.pos.z > TOWER_W.z0 && P.pos.z < TOWER_W.z1) {
      const inCar = P.pos.x < LIFT.x1 - 0.1 && P.pos.x > LIFT.x0 && Math.abs(P.pos.y - Lf.y) < 0.6;
      const stop = LIFT.stops.find((y) => Math.abs(P.pos.y - y) < 1.2);
      if (!this.power) return stop != null || inCar ? '<span class="xr-no">昇降機は動かない — 電源なし</span><em>発電所の中央制御室で所内電源を投入する</em>' : '';
      if (Lf.moving) return inCar ? `<span class="dr-busy">昇降中… EL.${(395 + Lf.y).toFixed(0)}</span>` : '<span class="dr-busy">昇降機が移動中…</span>';
      if (inCar) {
        const i = LIFT.stops.findIndex((y) => Math.abs(Lf.y - y) < 0.05), up = P.pitch > 0.25;
        const to = up ? LIFT.stops[i + 1] : LIFT.stops[i - 1];
        const nm = (y) => (y === CREST ? '天端' : y === GAL_UP ? '上段監査廊' : '下段監査廊');
        if (press && to != null) this.liftGo(to);
        const dn = LIFT.stops[i - 1], upS = LIFT.stops[i + 1];
        return `<kbd>F</kbd> ${to != null ? `${nm(to)}へ${up ? '上がる' : '下りる'}` : up ? 'これより上はない' : 'これより下はない'}<em>（${dn != null ? `正面を見て F：${nm(dn)}へ` : ''}${dn != null && upS != null ? '／' : ''}${upS != null ? `上を向いて F：${nm(upS)}へ` : ''}）</em>`;
      }
      if (stop != null && Math.abs(Lf.y - stop) > 0.05 && P.pos.x > LIFT.x1) {
        if (press) this.liftGo(stop);
        return '<kbd>F</kbd> 昇降機を呼ぶ';
      }
    }
    if (this.exBoat && !this.exBoat.open && Math.hypot(P.pos.x - this.exBoat.x, P.pos.z - this.exBoat.z) < this.exBoat.r + 1.5)
      return '<span class="xr-no">水位が足りない — 作業艇は川底に乗り上げている</span><em>天端の巻上機室（洪水吐きの上）で放流操作をすると下れる</em>';
    return '';
  }

  liftGo(y) {
    const Lf = this.lift; if (Lf.moving || Math.abs(Lf.y - y) < 0.05) return;
    Lf.target = y; Lf.moving = true; Lf.sndT = 0; this.placeLift();
    this.game.audio.sfx('dm_clunk', { pos: _v.set(Lf.cx, Lf.y + 1, Lf.cz) });
  }

  update(dt) {
    const g = this.game;
    if (!g || (g.state !== 'raid' && g.state !== 'dying')) return;
    this.t += dt;
    const P = g.player, pos = P.pos, cam = g.camera.position, K = this.K, M = K.M, W = g.weather?.cur;

    // ---- steep ground and deep water
    if (this.hasPrev && !P.dead && !P.vault) {
      const dx = pos.x - this.prev.x, dz = pos.z - this.prev.z;
      if ((dx || dz) && Math.abs(dx) + Math.abs(dz) < 3 && pos.y < damHeight(pos.x, pos.z) + 0.4) {
        if (inLake(pos.x, pos.z) && !inLake(this.prev.x, this.prev.z)) { pos.x = this.prev.x; pos.z = this.prev.z; }
        else if (!onStairs(pos.x, pos.z)) {
          slopeAt(pos.x, pos.z, _S);
          if (_S.s > 0.55) {
            const up = (dx * _S.x + dz * _S.z) / _S.s;          // uphill part of this frame's step (m)
            if (up > 0) { const keep = _S.s >= 1.3 ? 0 : clamp(1 - (_S.s - 0.55) / 0.75, 0.1, 1), cut = up * (1 - keep) / _S.s; pos.x -= _S.x * cut; pos.z -= _S.z * cut; }
          }
        }
      }
    }
    this.prev.copy(pos); this.hasPrev = true;
    // drowning: fell into the reservoir
    if (!P.dead && pos.z > DAM.z1 && pos.y < LAKE - 1.7 && damHeight(pos.x, pos.z) < LAKE - 1.7) {
      this.drownT += dt;
      if (this.drownT > 0.5) { this.drownT = 0; P.health.damage('thorax', 16); if (!this.drownMsg || this.t - this.drownMsg > 6) { this.drownMsg = this.t; g.hud.toast('貯水池に落ちた — 溺れている', 'warn'); } }
    }
    // sliding down the dam face: legs pay for the height lost on the concrete
    const onFace = pos.z > DAM.toeZ + 0.5 && pos.z < DAM.z0 - 0.6 && Math.abs(pos.x) < 70 && !(Math.abs(pos.x) < 15.2) && Math.abs(pos.y - faceY(pos.z)) < 1.5 && !this.inTower(pos) && inDamBody(pos.x, pos.z);
    if (onFace && !P.dead) {
      if (this.slideY == null) this.slideY = pos.y;
      pos.z -= dt * 3.2;                                            // no footing on a 52° face
      const lost = this.slideY - pos.y;
      if (lost > 3) { this.slideY = pos.y; const d = lost * 3.2; P.health.damage(Math.random() < 0.5 ? 'legL' : 'legR', d); g.camShake?.(0.2); }
    } else this.slideY = null;

    // ---- switches (station power, gate panel)
    if (this.sw) {
      const a = this.sw.at;
      if (Math.hypot(pos.x - a.x, pos.z - a.z) > 3 || P.dead) { this.sw = null; g.hud.toast('離れたため操作が中断された', 'warn'); }
      else if ((this.sw.t += dt) >= SWITCH_TIME) {
        const at = _v.set(a.x, a.y, a.z);
        if (this.sw.kind === 'power') {
          this.power = true; this.ind.power?.material.color.set('#40ff70'); this.placeLift();
          g.audio.sfx('dm_clunk', { pos: at }); g.onNoise?.(at, 55, P);
          g.hud.toast('所内電源を投入した — 堤体の昇降機（西の昇降塔）が動く', 'good');
        } else {
          this.flood = 'siren'; this.floodT = 0; this.amb.siren = 0; this.ind.gate?.material.color.set('#ffb020');
          g.hud.toast(`放流警報のサイレンが鳴り始めた — ${SIREN_TIME}秒後に放流が始まる。全域の敵に気付かれた`, 'warn');
        }
        this.sw = null;
      }
    }
    // ---- discharge
    if (this.flood === 'siren') {
      this.floodT += dt; this.amb.siren -= dt;
      if (this.amb.siren <= 0) { this.amb.siren = 6.2; const sp = _v.set(-13.3, DECK + 5, 37); g.audio.sfx('dm_siren', { pos: sp }); g.onNoise?.(sp, 170, P); }
      this.setFlow(clamp((this.floodT - SIREN_TIME + 8) / 8, 0, 1) * 0.6);
      if (this.floodT >= SIREN_TIME) {
        this.flood = 'on'; this.ind.gate?.material.color.set('#40ff70');
        if (this.exBoat) { this.exBoat.open = true; this.exBoat.lockLabel = null; }
        g.hud.toast('放流が始まった — 「放流に乗る作業艇」から脱出できる', 'good'); g.hud.showExtracts?.(6);
      }
    } else if (this.flood === 'on' && this.flowK < 1) this.setFlow(Math.min(1, this.flowK + dt * 0.25));

    // ---- lift
    const Lf = this.lift;
    if (Lf?.moving) {
      const d = Lf.target - Lf.y, step = Math.sign(d) * Math.min(Math.abs(d), LIFT_SPEED * dt);
      Lf.y += step;
      if (Math.abs(Lf.target - Lf.y) < 1e-3) { Lf.y = Lf.target; Lf.moving = false; g.audio.sfx('dm_clunk', { pos: _v.set(Lf.cx, Lf.y + 1, Lf.cz) }); }
      else if ((Lf.sndT -= dt) <= 0) { Lf.sndT = 1.1; g.audio.sfx('dm_lift', { pos: _v.set(Lf.cx, Lf.y + 1, Lf.cz) }); g.onNoise?.(_v, 18, null); }
      this.placeLift();
    }

    // ---- darkness inside the dam / the powerhouse basement
    const inside = (inDamBody(cam.x, cam.z) && cam.y < faceY(cam.z) + 0.3) || this.inTower(cam) || (cam.x > PH.x0 && cam.x < PH.x1 && cam.z > PH.z0 && cam.z < PH.z1 && cam.y < -0.4);
    this.lowK = damp(this.lowK, inside ? 1 : 0, 3.5, dt);
    const hemi = g.weather?.findHemi?.();
    if (hemi && W) { const base = W.rain ? hemi.intensity : W.hemi; if (this.lowK > 0.005 || this.hemiTouched) { hemi.intensity = base * lerp(1, 0.16, this.lowK); this.hemiTouched = this.lowK > 0.005; } }
    if (g.scene && (this.lowK > 0.005 || this.envTouched)) { if (!this.envTouched) this.envBase = g.scene.environmentIntensity ?? 1; g.scene.environmentIntensity = (this.envTouched ? g.scene.environmentIntensity : this.envBase) * lerp(1, 0.12, this.lowK); this.envTouched = this.lowK > 0.005; }

    // ---- lamps: glow strength follows the daylight, three real lights follow the camera at dusk / night
    const dark = clamp(1.3 - (W?.hemi ?? 1.2), 0, 1);
    if (M.lampGlow) M.lampGlow.color.setScalar(lerp(0.22, 1, dark));
    if (M.pool) M.pool.opacity = dark * 0.5;
    if (this.lampPool && (this.lampT = (this.lampT || 0) - dt) <= 0) {
      this.lampT = 0.3;
      const lamps = this.w.dmLamps || [], near = lamps.map((l) => ({ l, d: (l[0] - cam.x) ** 2 + (l[2] - cam.z) ** 2 + ((l[1] - cam.y) * 1.5) ** 2 })).filter((e) => e.d < 60 * 60).sort((a, b) => a.d - b.d).slice(0, this.lampPool.length).map((e) => e.l);
      for (const s of this.lampPool) s.want = near.includes(s.lamp) ? s.lamp : null;
      for (const l of near) if (!this.lampPool.some((s) => s.want === l)) { const f = this.lampPool.find((s) => !s.want); if (f) f.want = l; }
    }
    if (this.lampPool) for (const s of this.lampPool) {
      if (s.want !== s.lamp) { s.k = Math.max(0, s.k - dt * 5); if (s.k <= 0) { s.lamp = s.want; if (s.lamp) s.L.position.set(s.lamp[0], s.lamp[1] - 0.3, s.lamp[2]); else s.L.position.set(0, -60, 0); } }
      else if (s.lamp) s.k = Math.min(1, s.k + dt * 3);
      s.L.intensity = 60 * s.k * dark;
    }

    // ---- water: river flow, lake ripples, spillway veil, mist
    const fk = this.flowK || 0;
    M.riverMap.offset.y += dt * (0.22 + fk * 0.5);
    M.ripple.offset.x += dt * 0.006; M.ripple.offset.y += dt * 0.004;
    M.flowMap.offset.y += dt * (1.1 + fk * 0.9);
    const bt = this.w.dmBoat; if (bt) { const f = clamp((fk - 0.45) / 0.5, 0, 1), e = f * f * (3 - 2 * f); bt.G.position.y = lerp(bt.dry, bt.wet, e) + Math.sin(this.t * 1.3) * 0.05 * e; bt.G.rotation.z = bt.tilt * (1 - e) + Math.sin(this.t * 0.9) * 0.03 * e; }
    for (const s of this.mist) { const u = s.userData; s.position.y = u.base.y + Math.sin(this.t * 0.4 + u.ph) * 0.8 + fk * 2; s.material.opacity = (0.1 + fk * 0.22) * (0.7 + 0.3 * Math.sin(this.t * 0.6 + u.ph * 2)) * lerp(1, 0.35, dark); s.material.rotation = this.t * 0.03 + u.ph; }

    // ---- ambience
    const A = this.amb, vol = (x, z, r) => clamp(1.4 - Math.hypot(pos.x - x, pos.z - z) / r, 0, 1);
    if ((A.roar -= dt) <= 0) { A.roar = 1.9; const v = vol(0, 6, 150) * lerp(0.45, 1, fk) * lerp(1, 0.4, this.lowK); if (v > 0.02) g.audio.sfx('dm_roar', { pos: _v.set(clamp(pos.x, -12, 12), 2, 8), volume: v }); }
    if ((A.hum -= dt) <= 0) { A.hum = 2.3; const c = this.w.dmHum || []; for (const h of c) if (Math.hypot(pos.x - h.x, pos.z - h.z) < 34) g.audio.sfx('dm_hum', { pos: _v.set(h.x, h.y, h.z), volume: h.v ?? 1 }); }
    if ((A.river -= dt) <= 0) { A.river = 1.7; if (pos.z < -14 && pos.y < 8) { const rx = riverX(pos.z); if (Math.abs(pos.x - rx) < 30) g.audio.sfx('dm_river', { pos: _v.set(rx, -0.5, pos.z + rand(-4, 4)) }); } }
    if ((A.drip -= dt) <= 0) { A.drip = rand(0.6, 3.2); if (this.lowK > 0.5) g.audio.sfx('dm_drip', { pos: _v.set(pos.x + rand(-7, 7), pos.y + 1.5, pos.z + rand(-1, 1)) }); }
    if ((A.misc -= dt) <= 0) {
      A.misc = rand(4, 10);
      if (this.lowK < 0.3) {
        const night = g.weather?.isNight, r = Math.random();
        const name = r < 0.5 ? 'dm_gust' : r < 0.85 ? (night ? 'dm_gust' : 'dm_bird') : (night ? null : 'dm_crow');
        if (name) g.audio.sfx(name, { pos: _v.set(pos.x + rand(-35, 35), pos.y + rand(6, 16), pos.z + rand(-35, 35)), volume: W?.rain && name !== 'dm_gust' ? 0.3 : 1 });
      }
    }
  }

  /** Debug aid (game.world.rt.navReport()): what the ground nav connects to the first spawn. */
  navReport() {
    const nav = this.game.nav, n = nav.n, seen = new Uint8Array(n * n), w = this.w;
    const start = nav.nearestWalkable(w.playerSpawns[0].x, w.playerSpawns[0].z, 6), q = [start]; seen[start] = 1;
    while (q.length) { const k = q.pop(), i = k % n, j = (k / n) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= n || b >= n) continue; const m = b * n + a; if (!seen[m] && nav.walk[m]) { seen[m] = 1; q.push(m); } } }
    const ok = (p) => { const k = nav.nearestWalkable(p.x, p.z, 4); return k >= 0 && seen[k] === 1; };
    let walk = 0, reach = 0; for (let k = 0; k < n * n; k++) { if (nav.walk[k]) walk++; if (seen[k]) reach++; }
    const bad = (l, f) => l.filter((p) => !ok(p)).map(f);
    return { walk, reach, spawns: bad(w.playerSpawns, (p) => p.name), extracts: bad(w.extracts, (p) => p.name), pois: bad(w.pois, (p) => `${p.x},${p.z}`), bots: bad(w.botSpawns, (p) => `${p.x},${p.z}`), seen };
  }

  inTower(p) { return (p.z > TOWER_E.z0 && p.z < TOWER_E.z1 && p.y < CREST + 3.6 && ((p.x > TOWER_E.x0 && p.x < TOWER_E.x1) || (p.x > TOWER_W.x0 && p.x < TOWER_W.x1))); }
}

// ============================================================ guard posts (floors the ground nav can't reach)
{
  const N = PI, S = 0, E = PI / 2, W = -PI / 2;
  POSTS.dam = [
    { x: 2, y: DECK, z: 42.6, yaw: S, to: { x: -8, z: 42.6 }, kind: 'guard', p: 0.65, arc: 1.2 },            // hoist deck (reservoir side)
    { x: 9, y: DECK, z: 36.6, yaw: N, kind: 'drifter', p: 0.5, arc: 1.2 },                                   // hoist deck (valley side)
    { x: INTAKE.x - 2.9, y: CREST + 0.3, z: INTAKE.z + 1, yaw: W, kind: 'drifter', p: 0.45, arc: 1.4 },      // intake tower gallery
    // powerhouse: gallery over the hall, control room, turbine basement, annex roof
    { x: 50.4, y: 4.5, z: -65, yaw: W, to: { x: 50.4, z: -62 }, kind: 'mercenary', p: 0.55, arc: 1.0 },
    { x: 52.6, y: 4.5, z: -73.4, yaw: S, kind: 'guard', p: 0.5, arc: 1.2 },
    { x: 30, y: BASE + 0.02, z: -60.5, yaw: E, to: { x: 44, z: -60.5 }, kind: 'drifter', p: 0.65 },
    { x: 50, y: BASE + 0.02, z: -70, yaw: W, kind: 'drifter', p: 0.45, arc: 1.2 },
    { x: 52, y: 8.4, z: -62, yaw: N, to: { x: 52, z: -70 }, kind: 'drifter', p: 0.4, arc: 1.3 },
    // valve house roof (looks down the penstock), water-quality hut, site office
    { x: 101.3, y: CREST + 4.45, z: -65, yaw: W, kind: 'guard', p: 0.45, arc: 1.2 },
    { x: 30, y: 2.04, z: -1, yaw: W, kind: 'drifter', p: 0.35, arc: 1.0 },
    { x: -46.5, y: 0.64, z: -58.2, yaw: E, kind: 'drifter', p: 0.4, arc: 1.0 },
    // management office: lobby, upper corridor, roof
    { x: -90, y: CREST + 0.04, z: 26.4, yaw: S, kind: 'guard', p: 0.5, arc: 1.1 },
    { x: -101, y: CREST + 3.6, z: 19.2, yaw: E, to: { x: -93, z: 19.2 }, kind: 'drifter', p: 0.5 },
    { x: -92, y: CREST + 7.5, z: 27.6, yaw: E, to: { x: -88, z: 23 }, kind: 'guard', p: 0.5, arc: 1.4 },
    // staff housing: galleries + an open flat, the old school, the shrine hall, the pier head
    { x: -101, y: 19.6, z: -78.7, yaw: E, to: { x: -83, z: -78.7 }, kind: 'drifter', p: 0.55 },
    { x: -101, y: 16.8, z: -62.7, yaw: E, to: { x: -83, z: -62.7 }, kind: 'drifter', p: 0.5 },
    { x: -101, y: 19.6, z: -73, yaw: S, kind: 'mercenary', p: 0.35, arc: 0.9 },
    { x: -88, y: 14.04, z: -40.6, yaw: N, kind: 'drifter', p: 0.5, arc: 1.2 },
    { x: -92.5, y: 20.7, z: -122.4, yaw: S, kind: 'drifter', p: 0.4, arc: 0.9 },
    { x: -57, y: LAKE + 0.32, z: 88.6, yaw: W, kind: 'drifter', p: 0.4, arc: 1.3 },
  ];
}
export const DM_POSTS = POSTS.dam;

// ============================================================ tactical map data (src/map.js)
let _mapCache = null;
function reliefCanvas(mv) {
  const key = `${mv.size}|${mv.wx(0).toFixed(2)}|${mv.wx(1).toFixed(3)}|${mv.dpr || 1}`;
  if (_mapCache?.key === key) return _mapCache.cv;
  const S = mv.size, cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(S);
  const c = cv.getContext('2d'), rx = (x) => mv.wx(x), rz = (z) => mv.wz(z), E = HALF + 8, st = 2;
  for (let z = -E; z < E; z += st) for (let x = -E; x < E; x += st) {
    const h = groundY(x + 1, z + 1), px = rx(x), pz = rz(z), ws = rx(x + st) - px + 0.6, hs = rz(z + st) - pz + 0.6;
    if (z > DAM.z1 && h < LAKE) { c.fillStyle = 'rgba(52,92,112,0.62)'; c.fillRect(px, pz, ws, hs); continue; }
    if (z < -17 && h < -0.75) { c.fillStyle = 'rgba(60,104,124,0.6)'; c.fillRect(px, pz, ws, hs); continue; }
    // hypsometric tint + hill shading (light from the north-east)
    const sx = groundY(x + 3, z + 1) - groundY(x - 1, z + 1), sz = groundY(x + 1, z + 3) - groundY(x + 1, z - 1), sh = clamp(0.5 + (sx - sz) * -0.07, 0, 1);
    const t = clamp(h / 60, 0, 1), g0 = 40 + t * 46 + sh * 34;
    c.fillStyle = `rgba(${g0 * 0.86 | 0},${g0 | 0},${g0 * 0.7 | 0},0.78)`; c.fillRect(px, pz, ws, hs);
    if (Math.floor(h / 6) !== Math.floor(groundY(x + 3, z + 1) / 6) || Math.floor(h / 6) !== Math.floor(groundY(x + 1, z + 3) / 6)) { c.fillStyle = 'rgba(20,24,16,0.3)'; c.fillRect(px, pz, ws, hs); }
  }
  // stilling basin
  c.fillStyle = 'rgba(60,104,124,0.75)'; c.fillRect(rx(BASIN.x0), rz(BASIN.z0), rx(BASIN.x1) - rx(BASIN.x0), rz(BASIN.z1) - rz(BASIN.z0));
  // dam: face (lighter towards the crest), crest road, spillway
  for (let z = DAM.toeZ; z < DAM.z0; z += 1) { const k = (z - DAM.toeZ) / DAM.run; c.fillStyle = `rgba(${150 + k * 60 | 0},${150 + k * 58 | 0},${142 + k * 56 | 0},0.92)`; const hw = 34 + 36 * k; c.fillRect(rx(-hw), rz(z), rx(hw) - rx(-hw), rz(z + 1) - rz(z) + 0.6); }
  c.fillStyle = 'rgba(96,112,118,0.95)'; c.fillRect(rx(SPILL.x0), rz(DAM.toeZ), rx(SPILL.x1) - rx(SPILL.x0), rz(DAM.z0) - rz(DAM.toeZ));
  c.fillStyle = '#d8d5c8'; c.fillRect(rx(DAM.x0), rz(DAM.z0), rx(DAM.x1) - rx(DAM.x0), rz(DAM.z1) - rz(DAM.z0));
  // roads
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const r of Object.values(ROADS)) { c.strokeStyle = 'rgba(92,92,86,0.95)'; c.lineWidth = Math.max(2, (rx(r.w * 2) - rx(0))); c.beginPath(); r.pts.forEach((p, i) => (i ? c.lineTo(rx(p[0]), rz(p[1])) : c.moveTo(rx(p[0]), rz(p[1])))); c.stroke(); }
  c.fillStyle = '#5c5c56'; c.fillRect(rx(-22), rz(-46.7), rx(1) - rx(-22), rz(-41.3) - rz(-46.7));   // bridge
  for (const s of STAIRS) { c.strokeStyle = 'rgba(216,176,64,0.9)'; c.lineWidth = Math.max(2, rx(s.w * 2) - rx(0)); c.setLineDash([2, 2]); c.beginPath(); s.pts.forEach((p, i) => (i ? c.lineTo(rx(p[0]), rz(p[1])) : c.moveTo(rx(p[0]), rz(p[1])))); c.stroke(); c.setLineDash([]); }
  // inside the dam: galleries + adits (dashed), towers
  c.strokeStyle = 'rgba(120,190,230,0.95)'; c.lineWidth = 1.4; c.setLineDash([4, 3]);
  c.strokeRect(rx(GAL.x0), rz(GAL.z0), rx(GAL.x1) - rx(GAL.x0), rz(GAL.z1) - rz(GAL.z0));
  for (const s of [-1, 1]) c.strokeRect(rx(s * ADIT_X - 1), rz(13.2), rx(2) - rx(0), rz(GAL.z0) - rz(13.2));
  c.strokeRect(rx(GAUGE.x0), rz(GAUGE.z0), rx(GAUGE.x1) - rx(GAUGE.x0), rz(GAUGE.z1) - rz(GAUGE.z0)); c.setLineDash([]);
  for (const T of [TOWER_E, TOWER_W]) { c.fillStyle = 'rgba(30,34,38,0.9)'; c.fillRect(rx(T.x0), rz(T.z0), rx(T.x1) - rx(T.x0), rz(T.z1) - rz(T.z0)); c.strokeStyle = '#78beE6'; c.strokeRect(rx(T.x0), rz(T.z0), rx(T.x1) - rx(T.x0), rz(T.z1) - rz(T.z0)); }
  _mapCache = { key, cv };
  return cv;
}

export const MAP_VIEW = {
  title: 'HAISAWA DAM — TACTICAL MAP',
  grid: { start: -130, step: 52, count: 5 },
  areas: [
    ['天端道路 EL36', 0, 47], ['洪水吐き', 0, 24], ['減勢工', 0, -4], ['管理事務所', -98, 30], ['東の広場', 82, 34], ['取水塔', 50, 58], ['貯水池', 0, 92],
    ['艇庫', -84, 80], ['西道路', -122, -20], ['職員宿舎', -90, -70], ['旧小学校', -86, -40], ['神社', -92, -118], ['資材置き場', -40, -44],
    ['発電所', 40, -64], ['開閉所', 48, -106], ['鉄管路', 78, -66], ['バルブ室', 106, -64], ['上の東道路', 110, -24], ['覆道', 122, -100],
  ],
  roads: [],
  /** Ground layer under the buildings: relief, water, roads, the inside of the dam (one cached image). */
  drawBase(c, mv) { try { c.drawImage(reliefCanvas(mv), 0, 0, mv.size, mv.size); } catch (e) { /* the map still works without the relief */ } },
  /** Level / access marks and the state of the two switches. */
  drawExtra(c, mv, g) {
    const rx = (x) => mv.wx(x), rz = (z) => mv.wz(z);
    c.save();
    c.font = '600 11px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
    const marks = [[33, 33, '階段塔'], [-33, 33, '昇降機'], [ADIT_X, 12, '横坑'], [-ADIT_X, 12, '横坑'], [78, -58, '階段'], [-57, -25, '階段'], [-98, -106, '石段'], [-2, 29, '計測室']];
    for (const [x, z, t] of marks) {
      const px = rx(x), pz = rz(z);
      c.fillStyle = 'rgba(0,0,0,0.7)'; c.beginPath(); c.arc(px, pz, 4.5, 0, PI * 2); c.fill();
      c.strokeStyle = '#d8b040'; c.lineWidth = 1.3; c.beginPath(); c.arc(px, pz, 4.5, 0, PI * 2); c.stroke();
      mv.label(c, t, px + 7, pz + 4, '#e0c070');
    }
    mv.label(c, '監査廊：堤体の中（上段 EL20／下段 EL4）', rx(-28), rz(27), '#8fc8e8');
    mv.label(c, '谷底 EL0', rx(-6), rz(-90), '#b8c8a0'); mv.label(c, '湖面 EL31', rx(-20), rz(110), '#8fb8d0');
    const rt = g?.world?.rt;
    if (rt && g.world.dmGatePanel) { const p = g.world.dmGatePanel; mv.label(c, rt.flood === 'on' ? '放流中' : rt.flood === 'siren' ? '放流警報' : '放流操作盤', rx(p.x) - 10, rz(p.z) - 8, rt.flood === 'idle' ? '#e0c890' : '#ffb060'); }
    if (rt && g.world.dmPower) { const p = g.world.dmPower; mv.label(c, rt.power ? '所内電源：投入済み' : '所内電源', rx(p.x) + 6, rz(p.z) - 6, rt.power ? '#b8e08a' : '#e0c890'); }
    c.restore();
  },
};

export { PADS, GAL_LO, GAL_UP, CREST, BASE };
