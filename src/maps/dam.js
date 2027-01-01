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
import { uLit } from './dam-finish.js';
import { Portals } from './dam-portals.js';
import { layCover } from './dam-cover.js';
import * as THREE from 'three';
import { clamp, damp, lerp, rand, shuffle, glowTexture } from '../utils.js';
import { mulberry32 } from '../noise.js';
import { NavGrid } from '../physics.js';
import { Bot } from '../bots.js';
import { POSTS } from '../guard-posts.js';
import { registerSfx } from '../audio.js';
import { ITEMS, LOOT_TABLES } from '../items.js';
import { touchMode } from '../touch-mode.js';
import { PRELOADERS } from '../map-preload.js';
import { DamKit } from './dam-kit.js';
import { LP } from './dam-road.js';
import { Forest, loadForest, forestReady, FU } from './dam-forest.js';
import { Water, loadWater } from './dam-water.js';
import { furnish, dressWindows, dressWalls } from './dam-furnish.js';
import { dressRooms } from './dam-rooms.js';
import { STORIES } from './dam-stories.js';
import { decorate } from './dam-decor.js';
import { dressBox } from './dam-boxes.js';
import { PropBatch, propPack } from '../prop-models.js';
import { loadProps, propsReady, buildProps, buildRocks, propShades } from './dam-props.js';
import { LampShade, blankShade } from './dam-lampshade.js';
import { addWet, Probes } from '../fx/wet.js';
import { wetFloors, wetRooms } from './dam-wet.js';
import { GU, AIR, LAMPS, loadGround, setGroundLow, watchGround } from './dam-ground.js';
import { surfacesPBR } from '../surfaces.js';
import { Under, plantUnder, loadUnder, underReady } from './dam-under.js';
import { roadDistG, HWL,
  HALF, CREST, LAKE, GAL_LO, GAL_UP, BASE, DAM, SPILL, BASIN, PH, ROADS, STAIRS, PADS,
  damHeight, groundY, navLevel, slopeAt, inLake, inDamBody, onStairs, faceY, riverX, ensureGrids, buildCanopy, buildGround,
} from './dam-terrain.js';
import { crestRoad } from './dam-crest.js';
import { buildDamBody, GAL, ADIT_X, LIFT, DECK, GAUGE, TOWER_E, TOWER_W, INTAKE } from './dam-body.js';
import { buildPower } from './dam-power.js';
import { buildVillage, plantTrees, scatterNature } from './dam-village.js';

export { damHeight };
const PI = Math.PI;
const _bg = new THREE.Color('#c9cfc0'), _bg2 = new THREE.Color('#8496b4'), _bc = new THREE.Color();

// ------------------------------------------------------------ keys of this map
export const DM_KEYS = {
  kc_dm_relay: {
    name: '継電器室カード〈青〉', short: '青カード', type: 'key', card: true, map: 'dam', tier: 1, w: 1, h: 1, uses: 200, price: 170000, buyMul: 2.2,
    opens: 'dm_relay', opensName: '開閉所 継電器室', area: '灰沢ダム', color: '#3a78c0',
    desc: '灰沢ダム・開閉所の継電器室に対応する認証カード〈下位〉。保守員の工具と、電力会社が置いていった備品がそのまま残っている。',
  },
  kc_dm_ops: {
    name: '操作室カード〈黄〉', short: '黄カード', type: 'key', card: true, map: 'dam', tier: 2, w: 1, h: 1, uses: 160, price: 520000, buyMul: 2.2,
    opens: 'dm_ops', opensName: '管理事務所2階 操作室', area: '灰沢ダム', color: '#d8b830',
    desc: '灰沢ダム管理事務所の2階にある操作室の認証カード〈中位〉。占拠した傭兵が、押収した武器と金庫を運び込んでいる。',
  },
  kc_dm_gauge: {
    name: '計測室カード〈赤〉', short: '赤カード', type: 'key', card: true, map: 'dam', tier: 3, w: 1, h: 1, uses: 100, price: 1550000, buyMul: 2.2,
    opens: 'dm_gauge', opensName: '下段監査廊 計測室', area: '灰沢ダム', color: '#c03030',
    desc: '堤体の最深部、下段監査廊のプラムライン計測室を開く最上位カード〈上位〉。誰にも見つからない場所として、最も値の張る品が隠されている。',
  },
  key_dm_boat: {
    name: '艇庫の鍵', short: '艇庫', type: 'key', map: 'dam', w: 1, h: 1, uses: 150, price: 52000, buyMul: 2.4,
    opens: 'dm_boat', opensName: '貯水池 艇庫', area: '灰沢ダム', color: '#6a8aa0',
    desc: '灰沢ダム・貯水池の西岸にある艇庫の鍵。巡視艇の備品と、湖から引き上げられた物がしまわれている。',
  },
  key_dm_203: {
    name: '職員宿舎203号室の鍵', short: '203号', type: 'key', map: 'dam', w: 1, h: 1, uses: 150, price: 61000, buyMul: 2.4,
    opens: 'dm_203', opensName: '職員宿舎A棟 203号室', area: '灰沢ダム', color: '#b0884a',
    desc: '灰沢ダム職員宿舎A棟2階、203号室の鍵。所長の部屋で、退去のときに持ち出せなかった私物が残る。',
  },
  key_dm_tool: {
    name: '発電所 工具庫の鍵', short: '工具庫', type: 'key', map: 'dam', w: 1, h: 1, uses: 150, price: 66000, buyMul: 2.4,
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
registerSfx('dm_roar', {    // spillway water falling into the basin (one even piece every 4.2 s; each fades in while the last fades out, so nothing swells)
  prio: 1, reverb: 0.3, gain: 0.14, vary: 0.03, ref: 34,
  fn(v, t, p) { const e = { a: 0.7, hold: 3.6, d: 1.6 }; v.nb(t, { type: 'lowpass', f: 420 * p, q: 0.4, ...e, g: 0.5 }); v.nb(t, { f: 1500 * p, q: 0.5, ...e, g: 0.12 }); v.nb(t, { type: 'lowpass', f: 110, q: 0.7, ...e, g: 0.3 }); },
});
registerSfx('dm_river', {   // the river over stones
  prio: 1, reverb: 0.2, gain: 0.17, vary: 0.05, ref: 12,
  fn(v, t, p) { const e = { a: 0.7, hold: 3.4, d: 1.6 }; v.nb(t, { f: 1100 * p, q: 0.6, ...e, g: 0.2 }); v.nb(t, { f: 2600 * p, q: 0.8, ...e, g: 0.07 }); },
});
registerSfx('dm_hum', {     // transformers / generator hall: 50 Hz and its harmonics
  prio: 1, reverb: 0.25, gain: 0.022, vary: 0.002, ref: 9,
  fn(v, t) { for (const [f, g] of [[100, 0.3], [200, 0.14], [300, 0.07], [50, 0.2]]) v.tone(t, { type: 'sine', f, a: 0.7, hold: 5.3, d: 1.6, g }); },
});
registerSfx('dm_bird', {    // a small bird in the cedars (two or three notes)
  prio: 1, reverb: 0.35, gain: 0.2, vary: 0.2, ref: 20,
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
  prio: 3, reverb: 0.45, gain: 0.17, vary: 0, ref: 60,
  fn(v, t) { for (const [m, g] of [[1, 0.3], [1.5, 0.12], [2, 0.08]]) { v.tone(t, { type: 'sawtooth', f: 250 * m, f2: 560 * m, a: 1.2, d: 2.2, g }); v.tone(t + 3.2, { type: 'sawtooth', f: 560 * m, f2: 260 * m, a: 0.3, d: 2.8, g: g * 0.9 }); } },
});
registerSfx('dm_lift', {    // lift motor + rattling car
  prio: 2, reverb: 0.3, gain: 0.1, vary: 0.02, ref: 7,
  fn(v, t) { const e = { a: 0.2, hold: 0.95, d: 0.5 }; v.tone(t, { type: 'sawtooth', f: 58, ...e, g: 0.2 }); v.nb(t, { f: 320, q: 2, ...e, g: 0.16 }); },
});
registerSfx('dm_clunk', {   // lift doors / breaker thrown
  prio: 2, reverb: 0.25, gain: 0.28, vary: 0.05, ref: 7,
  fn(v, t) { v.nb(t, { type: 'lowpass', f: 500, a: 0.004, d: 0.18, g: 0.5 }); v.tone(t, { type: 'sine', f: 90, f2: 55, a: 0.008, d: 0.16, g: 0.3 }); },
});

const SWITCH_TIME = 5;      // station power / gate panel (seconds, must stay close)
const SIREN_TIME = 40;      // discharge starts this long after the gate order
const LIFT_SPEED = 2.6;

PRELOADERS.dam = () => { const low = touchMode || globalThis.game?.settings?.quality === 'low'; return Promise.all([loadGround(low), loadForest(low), loadUnder(low), loadProps(), loadWater(), propPack('cars'), propPack('loot')]); };

// ============================================================ build
/** Boxes whose searched side had no room to stand (flats with chance furnishing): type|x|y|z → x, z, yaw. */
const LOOT_FIX = {
  'jacket|-99.8|14.85|-77.5': [-99.88, -77.5, 0], 'jacket|-93.8|17.65|-77.5': [-94.28, -77.5, 0], 'jacket|-91.37|17.22|-72.76': [-91.37, -72.84, 0], 'jacket|-85.1|19.6|-70.85': [-84.9, -72.11, -2.94],
  'jacket|-81.8|20.45|-77.5': [-82.28, -77.5, 0], 'jacket|-85.1|14|-54.85': [-85.02, -54.85, 2.99], 'jacket|-99.8|17.65|-61.5': [-100.28, -61.5, 0],
  'jacket|-93.2|19.6|-59.6': [-93.28, -59.6, 1.75], 'jacket|-93.8|20.45|-61.5': [-94.28, -61.5, 0], 'crate|72.4|33.92|84': [72.53, 83.91, 1.57], 'medcase|87.7|36|31.3': [87.94, 31.3, 0],
};

export function buildDam(w) {
  ensureGrids();
  const K = new DamKit(w);
  const rt = new DamRuntime(w, K);
  w.half = HALF;
  w.rt = rt;
  w.mapView = MAP_VIEW;
  w.dm = { K };
  w.dmCars = new PropBatch(w.quality); w.dmCars.w = w;      // vehicles from the common set (dam-cars.js)
  // what a bullet, a blast or a boot meets on the open ground (src/effects.js: dust, chips, marks)
  { const yards = ['admin', 'plazaE', 'valve', 'power', 'switchyard', 'yardW', 'toeW', 'toeE', 'boat'].map((k) => PADS[k]); w.surfaceKind = (x, y, z) => {
    if (Math.abs(y - groundY(x, z)) > 0.5) return null; if (roadDistG(x, z) < 0.02) return (z < -104 && x < -30) || (x > -40 && x < -24 && z > -100 && z < 10) || (x < -76 && z > 55) ? 'gravel' : 'asphalt'; if (z > 40 && y < HWL - 0.5) return 'gravel';
    return yards.some((p) => x > p[0] && x < p[2] && z > p[1] && z < p[3]) || (z < -12 && Math.abs(x - riverX(z)) < 11) ? 'gravel' : 'dirt'; }; }

  plantTrees(w, K); buildCanopy(K.inst.cedar);
  buildGround(w, K);
  // furniture: boxes placed with w.C are drawn as what they stand for (dam-furnish.js); the collision stays the box
  const HOUSES = [[24, -78, 56.2, -52], [-104, 18, -84, 30], [-104, -78, -80, -70], [-104, -62, -80, -54], [-100, -46, -76, -36.6], [-50, -60, -43, -56.4], [28, -3, 32, 1], [-88, 78, -80, 86], [57, -101, 65, -94], [99, -70, 104, -60], [-118, 47, -106, 55]];
  const indoor = (cx, cz, f) => { const q = HOUSES.some((h) => cx > h[0] && cx < h[2] && cz > h[1] && cz < h[3]), was = K.region; if (q) K.region = `in:f${Math.floor(cx / 26)}:${Math.floor(cz / 22)}`; const r = f(); K.region = was; return r; };
  const C0 = w.C; w.C = (cx, y0, cz, W, H, D, mat, o) => C0.call(w, cx, y0, cz, W, H, D, mat, o?.visible !== false && indoor(cx, cz, () => furnish(K, cx, y0, cz, W, H, D, mat, o)) ? { ...o, visible: false } : o);
  buildDamBody(w, K);
  buildPower(w, K, rt);
  buildVillage(w, K, rt);
  crestRoad(w, K);
  decorate(w, K);
  delete w.C;
  const school = (x, z) => x > -101 && x < -75 && z > -47 && z < -36, shrineAt = (x, z) => x > -97 && x < -88 && z < -118;
  dressWindows(K, (x, z, y) => (school(x, z) || shrineAt(x, z) ? 'wood' : x > PH.x0 - 1 && x < PH.x1 + 1 && z > PH.z0 - 1 && z < PH.z1 + 1 ? (y > 4 && x < 48.5 ? null : 'dark') : 'alu'));
  dressWalls(K, (x, z) => school(x, z) || shrineAt(x, z));
  for (const l of w.loot) { const f = LOOT_FIX[[l.type, ...[l.x, l.y, l.z].map((v) => Math.round(v * 100) / 100)].join('|')]; if (f) [l.x, l.z, l.rot] = f; }
  dressRooms(w, K, STORIES);
  layCover(w, K);
  scatterNature(w, K);
  rt.water = new Water(w, K);
  rt.buildLift();
  rt.buildDynamic();
  K.finish(); w.dmCars.build(w.objects); w.propBatches.push(w.dmCars); addWet(w, wetFloors()); w.probes = new Probes(wetRooms(), { size: 160, face: 96, far: 90 }); w.drip = 0.4;

  w.extracts = [
    { name: '西の県道', x: -126.5, z: 40, r: 3.5, noLamp: true },
    { name: '下流の林道', x: -40.4, z: -126.5, r: 3.5, noLamp: true },
    { name: '東の覆道', x: 127, z: -108, r: 3.5, noLamp: true },
    { name: '貯水池の旧道', x: 80.5, z: 126.5, r: 3.2, noLamp: true },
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
const _S = { x: 0, z: 0, s: 0 }, _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _z0 = new THREE.Vector3();
const EMPTY = [], _wh = new THREE.Color('#f2f4f6');

/** Doors of the goods lift: four sliding leaves, wired-glass slits, kick plates, scrapes from the trolleys, a taped note about the power. */
function liftDoorTex(width) {
  const W = 1024, H = 576, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), R = mulberry32(515), m = W / width; c.fillStyle = '#8f9c94'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 4; i++) {
    const x = (i * W) / 4, w = W / 4, g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, 'rgba(0,0,0,0.34)'); g.addColorStop(0.035, 'rgba(255,255,255,0.16)'); g.addColorStop(0.08, 'rgba(0,0,0,0)'); g.addColorStop(0.92, 'rgba(0,0,0,0)'); g.addColorStop(0.97, 'rgba(255,255,255,0.1)'); g.addColorStop(1, 'rgba(0,0,0,0.42)'); c.fillStyle = g; c.fillRect(x, 0, w, H);
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(x + w - 2, 0, 3, H); if (i === 1 || i === 2) { const gx = x + w / 2 - 17; c.fillStyle = '#39423f'; c.fillRect(gx - 7, 118, 48, 176); c.fillStyle = '#12191a'; c.fillRect(gx, 125, 34, 162); c.strokeStyle = 'rgba(150,170,160,0.4)'; c.lineWidth = 1; for (let q = 0; q < 34; q += 8) { c.beginPath(); c.moveTo(gx + q, 125); c.lineTo(gx + q, 287); c.stroke(); } for (let q = 125; q < 287; q += 8) { c.beginPath(); c.moveTo(gx, q); c.lineTo(gx + 34, q); c.stroke(); } c.fillStyle = 'rgba(210,230,225,0.12)'; c.beginPath(); c.moveTo(gx, 250); c.lineTo(gx + 34, 170); c.lineTo(gx + 34, 125); c.lineTo(gx, 200); c.fill(); }
  }
  const kick = H - 74; c.fillStyle = '#6d7671'; c.fillRect(0, kick, W, 74); c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(0, kick, W, 2); for (let i = 0; i < 4; i++) for (const q of [0.06, 0.5, 0.94]) { c.fillStyle = '#4a524e'; c.beginPath(); c.arc((i + q) * W / 4, kick + 10, 2.6, 0, 7); c.fill(); }
  for (let i = 0; i < 150; i++) { const y = kick - 130 + R() * 200, x = R() * W, l = 10 + R() * 90; c.strokeStyle = R() < 0.6 ? `rgba(40,46,43,${0.1 + R() * 0.25})` : `rgba(208,214,208,${0.1 + R() * 0.25})`; c.lineWidth = 0.6 + R() * 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y + (R() - 0.5) * 5); c.stroke(); }      // trolleys
  for (let i = 0; i < 46; i++) { const x = R() * W, y = H - R() ** 2 * 60, r = 3 + R() * 13, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(96,52,26,${0.35 + R() * 0.4})`); g.addColorStop(1, 'rgba(96,52,26,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 26; i++) { const x = R() * W, h = 40 + R() * 190; const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `rgba(38,42,34,${0.12 + R() * 0.2})`); g.addColorStop(1, 'rgba(38,42,34,0)'); c.fillStyle = g; c.fillRect(x, 0, 3 + R() * 16, h); }
  // yellow edge on the meeting leaves, rating plate, the note
  c.fillStyle = '#c79a1e'; for (const x of [W / 2 - 9, W / 2 + 3]) c.fillRect(x, 0, 6, kick); c.fillStyle = 'rgba(30,30,24,0.55)'; for (let i = 0; i < 40; i++) c.fillRect(W / 2 - 9 + R() * 16, R() * kick, 2 + R() * 4, 3 + R() * 12);
  const J = '"Hiragino Kaku Gothic ProN","Noto Sans JP",sans-serif'; c.fillStyle = '#d9dbd2'; c.fillRect(W * 0.78, 150, 0.62 * m * 0.55, 66); c.fillStyle = '#23302b'; c.textAlign = 'center'; c.font = `700 17px ${J}`; const px = W * 0.78 + 0.31 * m * 0.55; c.fillText('人荷用昇降機', px, 172); c.font = `600 14px ${J}`; c.fillText('積載 1500 kg', px, 191); c.fillText('定員 23 名', px, 208);
  c.save(); c.translate(W * 0.17, 205); c.rotate(-0.035); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(-66, -50, 138, 106); c.fillStyle = '#e6e1cf'; c.fillRect(-69, -53, 138, 106); c.fillStyle = 'rgba(196,178,120,0.75)'; c.fillRect(-26, -62, 52, 17); c.fillStyle = '#a5281c'; c.font = `800 24px ${J}`; c.fillText('停電中', 0, -14); c.fillStyle = '#26241f'; c.font = `600 13px ${J}`; c.fillText('主電源は発電所', 0, 12); c.fillText('附属棟 1 階 配電盤', 0, 32); c.restore();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** The panes that glow at night (src/weather.js) are meant for the view from outside: whoever stands in the room looks through the glass into the night. Where a room lies on one side only that side goes dark, between two rooms both do. */
function outward(mesh, rooms) {
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color(), one = new Float32Array(mesh.count), at = (d) => { const x = p.x + n.x * d, y = p.y, z = p.z + n.z * d; return rooms.find((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 && y > r.y0 && y < r.y0 + r.h); };
  for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); p.setFromMatrixPosition(m); n.setFromMatrixColumn(m, 2).normalize(); const a = at(0.6), b = at(-0.6), L = (a || b)?.lamps?.filter((l) => l.pow !== 0); one[i] = (a && b) || L?.length === 0 ? 2 : a ? -1 : b ? 1 : 0; if (L?.length && mesh.instanceColor) { c.set(L[0].glow || '#ffe6c0'); if (c.b > c.r * 0.72) { mesh.getColorAt(i, c); c.r *= 0.62; c.b *= 2.1; mesh.setColorAt(i, c); mesh.instanceColor.needsUpdate = true; } } }      // no lamp burning: a black window; fluorescent tubes: a white one
  mesh.geometry.setAttribute('aOut', new THREE.InstancedBufferAttribute(one, 1)); const M = mesh.material;
  M.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aOut; varying float vOut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOut = aOut;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOut;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vOut > 1.5 || (vOut > 0.5 && !gl_FrontFacing) || (vOut < -0.5 && gl_FrontFacing)) discard;'); };
  M.customProgramCacheKey = () => 'dm-out'; M.forceSinglePass = true; M.needsUpdate = true;      // in two passes three.js turns the winding round: gl_FrontFacing would be true for both sides
}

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

  /** 区域を片付ける時 (World.dispose)。dm-portals の見張りは区域の組み立て後にゲームの scene へ足すので、ここで外さないと古いダムが丸ごと残り続ける。灯りの影の絵もここで返す。 */
  dispose() {
    this.unhook?.();
    const V = this.portals; if (V) { V.show(); V.guard.removeFromParent(); this.portals = null; }
    if (this.shade) { this.shade.dispose(); this.shade = null; LAMPS.tLs.value = blankShade(); }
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
    M.liftDoor ||= new THREE.MeshStandardMaterial({ map: liftDoorTex(dp), roughness: 0.55, metalness: 0.25 });
    const doors = LIFT.stops.map((y) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, dp), M.liftDoor); m.position.set(x1 + 0.05, y + 1.1, cz); w.objects.add(m);
      return { y, m, box: B(x1 + 0.02, y, z0, x1 + 0.1, y + 2.2, z1, { noNav: true }) };
    });
    this.lift = { G, parts, gate, gateBox, doors, y: Y, target: Y, moving: false, sndT: 0, cx, cz };
    // a light inside the car (created once; follows the car)
    const L = new THREE.PointLight('#ffe2b0', 0, 7, 2); L.position.set(0, 2.0, 0); L.castShadow = false; G.add(L); this.lift.light = L;
  }

  buildDynamic() {
    const w = this.w, K = this.K;
    // outdoor lamp pool: three lights that sit on the street lamps nearest to the camera when it is dark
    { const M2 = this.veilM = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), G2 = new THREE.PlaneGeometry(2, 2.36); for (const s of [-1, 1]) { const m = new THREE.Mesh(G2, M2); m.position.set(s * ADIT_X, GAL_LO + 1.21, 13.16); m.name = 'veil'; m.renderOrder = 6; m.matrixAutoUpdate = false; m.updateMatrix(); this.w.objects.add(m); } }      // seen from the dark the opening is all glare; it clears as one walks up to it
    this.lampPool = []; this.bounce = new THREE.HemisphereLight('#f4f1e6', '#a9b3a4', 0); this.bounce.name = 'bounce'; this.w.objects.add(this.bounce);
    for (let i = 0; i < 3; i++) { const L = new THREE.PointLight('#ffdcae', 0, 22, 1.7); L.position.set(0, -60, 0); L.castShadow = false; w.objects.add(L); this.lampPool.push({ L, lamp: null, k: 0 }); }
    // indicator of the station power switch + gate panel (own tiny materials: colour changes are uniform updates)
    this.ind = {};
    for (const [key, p] of [['power', w.dmPower], ['gate', w.dmGatePanel]]) {
      if (!p) continue;
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 8), new THREE.MeshBasicMaterial({ color: '#ff3020', toneMapped: false })); m.scale.z = 0.6;
      m.position.set(p.x, p.y + 0.55, p.iz ?? p.z - 0.62); w.objects.add(m); this.ind[key] = m;
    }
  }

  // ---------------------------------------------------------------- forest, undergrowth, props, boulders (need the renderer / downloaded data: built when the first raid starts)
  attachAssets(game) {
    const w = this.w, K = this.K, low = game.settings?.quality === 'low' || touchMode, key = (low ? 'low' : game.settings?.quality || 'medium');
    if (this.forest && this.assetQ !== key) { for (const o of [this.forest.group, this.under.group]) { w.objects.remove(o); o.traverse((m) => m.isInstancedMesh && m.dispose()); } this.forest = null; this.forestP = null; }   // quality changed since the last raid
    if (this.forest || this.forestP) return; this.assetQ = key;
    const build = () => {
      if (this.forest || w.objects.parent == null) return;
      const safe = (n, f) => { try { f(); } catch (e) { console.error('[dam] ' + n, e); } };        // one missing asset must not take the forest with it
      if (!this.dressed) { this.dressed = true; safe('props', () => { this.props = buildProps(K.props, w.objects); K.near.push(...propShades(K, w.objects)); }); safe('rocks', () => { this.rocks = [buildRocks(K.inst.rock, K.M.boulder, w.objects), buildRocks(K.inst.stump, K.M.deadwood, w.objects, /^tree_stump/), buildRocks(K.inst.log, K.M.deadwood, w.objects, /^dead_tree_trunk_0/)].filter(Boolean); }); }
      this.forest = new Forest(game.renderer, K.inst.cedar, K.inst.lod, { quality: key });
      this.under = new Under((K.under ||= plantUnder(w, K)), { quality: key });
      w.objects.add(this.forest.group, this.under.group); w.scene.updateMatrixWorld(); this.stood = false; this.water.low = low; this.water.tag(w.scene, [this.forest.imp]);
      if (this.hooked) return; this.hooked = true;
      const scene = w.scene, prev = scene.onBeforeRender, V = (this.portals = new Portals(scene, w.rooms)); let t = game.time;
      const hook = (r, s, cam) => {      // pick the visible trees with the exact camera of every render (killcam, scopes…)
        if (game.world !== w) { scene.onBeforeRender = prev; return; }
        if (this.water.busy || !this.forest || !(cam.layers.mask & 1)) return;               // the mirror pass of the lake itself; overlay passes (thermal sight)
        V.pick(cam); this.water.reflect(r, s, cam, FU, V); const now = game.time; this.forest.update(Math.max(0, Math.min(0.1, now - t)), cam, w.sun, V); this.under.update(cam, V); for (const q of this.rocks || []) q.update(cam, w.sun, V); t = now; V.hide(this.fixed, game.containers?.list);
      };
      scene.onBeforeRender = hook; this.unhook = () => { if (scene.onBeforeRender === hook) scene.onBeforeRender = prev; };
    };
    if (forestReady() && underReady() && propsReady()) build(); else this.forestP = Promise.all([loadForest(low), loadUnder(low), loadProps().catch((e) => console.warn('[dam] props', e))]).then(build).catch((e) => console.error('[dam] assets', e));
  }

  /** Sort out what never moves: no matrices to compute for it (still), and dam-portals.js may leave it out of the picture (fixed: geometry in world coordinates; things: doors, lift, water). Once at the start and once more when the wood and the furniture have been loaded. */
  stand(g) {
    const V = this.portals, zero = (o) => o.isMesh && !o.children.length && o.matrixAutoUpdate && o.position.lengthSq() === 0 && o.quaternion.w === 1 && o.scale.x === 1 && o.scale.y === 1 && o.scale.z === 1, add = this.w.objects.children.filter(zero);
    for (const o of add) { o.updateMatrixWorld(true); o.matrixAutoUpdate = false; } this.still = [...(this.still || []), ...add];
    const own = new Set(Object.values(this.w.M)); this.fixed = [...this.still, ...g.scene.children.filter((o) => zero(o) && o.castShadow && own.has(o.material))].filter((o) => o.frustumCulled && !o.isInstancedMesh && !o.isBatchedMesh && !o.isSkinnedMesh && ![].concat(o.material).some((m) => m.isShaderMaterial));
    if (!V) return; this.stood = true; V.things.length = V.inst.length = 0; const W = this.water, wet = new Set([W.lake, W.river, W.flood, W.basin, W.boil, W.veil, ...W.weeps, ...W.sheets]), not = new Set([this.lift?.G, this.forest?.group, this.under?.group, ...this.still]);
    for (const o of wet) if (o) V.thing(o, 2); if (this.lift) V.thing(this.lift.G, 0.3, GAL_LO - 6, CREST + 6);
    for (const o of this.w.objects.children) if (!wet.has(o) && !not.has(o) && !o.isLight && (o.isGroup || (o.isMesh && !o.isInstancedMesh && !o.isBatchedMesh))) V.thing(o, 1.2);
    g.scene.traverse((o) => { if (o.isInstancedMesh) V.inst.push(o); });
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
    const T = this.K.trees || []; for (let q = 0; q < T.length; q += 2) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {   // stems: only the cells a bot could not stand in
      const i = Math.floor((T[q] + half) / res) + a, j = Math.floor((T[q + 1] + half) / res) + b; if (i < 0 || j < 0 || i >= n || j >= n) continue;
      if (Math.hypot(-half + (i + 0.5) * res - T[q], -half + (j + 0.5) * res - T[q + 1]) < 0.62) nav.walk[j * n + i] = 0;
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

  /** Mean indirect light of a room: flux of its lamps over its surface, times what paint and concrete give back. */
  bounceOf(r) {
    const w = r.x1 - r.x0, d = r.z1 - r.z0, A = 2 * (w * d + (w + d) * r.h), c = new THREE.Color(0, 0, 0), t = new THREE.Color(); let f = 0; const add = (p, h, q = 1) => { if (!(p > 0)) return; p *= q; f += p; const m = t.set(h || '#ffe6c4'); c.r += m.r * p; c.g += m.g * p; c.b += m.b * p; };
    if (r.lamps) for (const l of r.lamps) add((l.pow ?? 1) * 14, l.col || '#ffd9a8', l.flk ? 0.7 : 1); for (const l of this.w.dmLamps || []) if (l[3] && l[0] > r.x0 && l[0] < r.x1 && l[2] > r.z0 && l[2] < r.z1 && l[1] > r.y0 && l[1] < r.y0 + r.h + 3) add(l[3], l[4]);
    if (f > 0) c.multiplyScalar(1 / f); return { k: Math.min(1.1, ((4 * Math.PI * f) / A) * 0.27), c: f > 0 ? c.lerp(t.set('#ffffff'), 0.35) : c };
  }

  // ---------------------------------------------------------------- raid lifecycle
  start(game, sp) {
    this.game = game; this.t = 0; this.lowK = 0; this.hasPrev = false; this.power = false; this.flood = 'idle'; this.floodT = 0; this.sw = null;
    this.hemiTouched = this.envTouched = false; this.drownT = 0; this.slideY = null;
    Object.assign(this.amb, { roar: 0, hum: 0, river: 0, misc: 5, drip: 3, siren: 0 });
    if (this.coverFor !== this.w.cover && this.w.cover && this.w.dmCover) { this.w.cover.push(...this.w.dmCover); this.coverFor = this.w.cover; }
    this.attachAssets(game);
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
    this.flowK = k; this.water.setFlow(k);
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

    if (g.weather?.windowMesh && g.weather.windowMesh !== this.winM) { this.winM = g.weather.windowMesh; outward(this.winM, this.w.rooms || []); }
    if (!this.fixed || (this.portals && !this.stood)) this.stand(g); this.portals?.work(this.fixed, 1.2);
    if (!this.hung && this.w.indoorLights) { this.hung = true; this.K.hangLamps(); for (const s of this.w.indoorLights.pool || []) s.L.distance = 9.0625; }
    // ---- darkness inside the dam / the powerhouse basement
    const inside = (inDamBody(cam.x, cam.z) && cam.y < faceY(cam.z) + 0.3) || this.inTower(cam) || (cam.x > PH.x0 && cam.x < PH.x1 && cam.z > PH.z0 && cam.z < PH.z1 && cam.y < -0.4);
    if (!this.gWatch) { const gm = this.K.M.ground; for (const o of this.w.objects.children) if (o.material === gm) o.renderOrder = 0.5;      // the ground comes after everything that hides parts of it
      this.gWatch = watchGround(this.w.objects.children.filter((o) => o.isMesh && o.material === gm), gm, g, () => this.lowK < 0.05 && !this.inRoom) || {}; } this.lowK = damp(this.lowK, inside ? 1 : 0, 3.5, dt);
    this.openK = damp(this.openK || 0, cam.y < 8 && cam.z > 9 && cam.z < 32.2 && Math.abs(Math.abs(cam.x) - ADIT_X) < 1.3 ? 1 : 0, 3, dt); const dk = this.lowK * (1 - this.openK); GU.uEnc.value = 0.0416 / lerp(1, 0.26, dk); if (this.veilM) this.veilM.color.copy(AIR.uHzH.value).multiplyScalar(0.22 * this.lowK * clamp((cam.z - 15) / 13, 0, 1));      // in an adit one looks out into the light: only the walls stay dark
    const hemi = g.weather?.findHemi?.();
    if (hemi && W) { const base = W.rain ? hemi.intensity : W.hemi; const moon = g.night ? (W.rain ? 2.7 : 4.2) : 1; if (this.lowK > 0.005 || moon > 1 || this.hemiTouched) { hemi.intensity = base * lerp(1, 0.3, dk) * moon; this.hemiTouched = this.lowK > 0.005 || moon > 1; } }
    if (hemi && W && this.duskOf !== W) { this.duskOf = W; if (g.weather?.opts?.time === 'dusk') hemi.color.lerp(_bg2, 0.6); }      // the shade at dusk is lit by a blue sky, not by the pink one
    // one sky, four lights: clear = a hard warm sun against blue shade; cloud and fog = almost no direct light, soft faint shadows; dusk = orange where the last sun strikes, blue everywhere else
    { const s = g.world?.sun, o = g.weather?.opts; if (s && W && hemi && o && !g.night && this.sunOf !== W) { this.sunOf = W; const dusk = o.time === 'dusk', [k, h, sh] = { clear: dusk ? [1.75, 0.86, 1] : [1.62, 0.8, 1], overcast: dusk ? [0.6, 1.12, 0.6] : [0.5, 1.3, 0.55], fog: [0.22, 1.32, 0.25], rain: [0.6, 1.12, 0.45] }[o.weather] || [1, 1, 1]; s.intensity *= k; if (!W.rain) W.hemi *= h; hemi.intensity *= h; if (s.shadow) s.shadow.intensity = sh; if (o.weather === 'clear') { s.color.set(dusk ? '#ff8f46' : '#fff0da'); if (!dusk) { hemi.color.lerp(_bg2, 0.55); this.hemiTouched = true; } } else if (!dusk) s.color.lerp(_wh, 0.6); } else if (s?.shadow && g.night) s.shadow.intensity = 1; AIR.uDsk.value = o?.time === 'dusk' ? 1 : 0; AIR.uSkC.value.set(o?.weather === 'clear' ? (g.night ? 0.12 : 1) : 0, g.night && o?.weather === 'clear' ? 1 : g.night && o?.weather === 'overcast' ? 0.25 : 0); if (s) AIR.uSkM.value.copy(s.position).sub(s.target?.position || _z0).normalize(); }
    { const s = g.world?.sun, o = g.weather?.opts; if (s && W && g.night && this.moonOf !== W) { this.moonOf = W; s.intensity *= W.rain ? 2.7 : { clear: 4.9, overcast: 3.9 }[o?.weather] ?? 2.75; s.color.set('#a8b5d6'); } }      // the valley by moonlight: shore, roads and roofs can be read without a lamp. Once per weather change (apply() resets it). Not through world.wx: that marks a map without air (space suit, light on the hands)
    if (g.scene && (this.lowK > 0.005 || this.envTouched)) { if (!this.envTouched) this.envBase = g.scene.environmentIntensity ?? 1; g.scene.environmentIntensity = (this.envTouched ? g.scene.environmentIntensity : this.envBase) * lerp(1, 0.26, dk); this.envTouched = this.lowK > 0.005; }

    // ---- what the walls of a lit room send back: without it everything turned away from the lamps is black
    { const isIn = (r) => cam.x > r.x0 - 0.1 && cam.x < r.x1 + 0.1 && cam.z > r.z0 - 0.1 && cam.z < r.z1 + 0.1 && cam.y > r.y0 - 0.1 && cam.y < r.y0 + r.h + 1.5; let r = this.inRoom; if (!r || !isIn(r)) r = this.inRoom = (this.w.rooms || []).find(isIn) || null;
      const b = r ? (r.bnc ||= this.bounceOf(r)) : null, k = b ? b.k * lerp(1, 0.4, this.lowK) * (g.world.indoorLights?.power ?? 1) : 0; const ab = this.airB || 0, c2 = ab > k ? _bc : b?.c; uLit.value = g.world.indoorLights?.power ?? 1; this.bounce.intensity = damp(this.bounce.intensity, Math.max(k, ab), 5, dt); if (c2) { this.bounce.color.copy(c2); this.bounce.groundColor.copy(c2).multiply(_bg); } const q = LAMPS.uLmN.value ? Math.max(0, this.bounce.intensity - (b ? b.k * 0.15 * (g.world.indoorLights?.power ?? 1) : 0)) : 0; LAMPS.uBnS.value.copy(this.bounce.color).multiplyScalar(q); LAMPS.uBnG.value.copy(this.bounce.groundColor).multiplyScalar(q);      // underground the walls work out their own bounce (LAMPS): people, doors and boxes keep this one, the walls take it off again
      }

    { const s = g.world?.sun, E = s ? s.intensity * Math.max(0, _v.copy(s.position).sub(s.target?.position || _z0).normalize().y) : 0, k = 0.045 * (1 - this.lowK) * (this.inRoom ? 0.4 : 1) * (g.night ? 0.25 : 1), h = hemi ? hemi.intensity * 0.8 : 0; if (s) AIR.uBnc.value.setRGB((s.color.r * E + h * (hemi?.color.r ?? 1)) * k, (s.color.g * E + h * (hemi?.color.g ?? 1)) * k * 0.97, (s.color.b * E + h * (hemi?.color.b ?? 1)) * k * 0.88); }
    // ---- lamps: glow strength follows the daylight, three real lights follow the camera at dusk / night
    const wo = g.weather?.opts, dark = wo?.time === 'day' ? { clear: 0, rain: 0.6, fog: 0.55 }[wo.weather] ?? 0.12 : clamp(1.3 - (W?.hemi ?? 1.2), 0, 1);      // by day the lamps only burn in rain and fog
    if (M.lampGlow) M.lampGlow.color.setScalar(lerp(0.05, 1, dark));
    if (M.pool) M.pool.opacity = dark * 0.5;
    if (M.skylight) M.skylight.color.copy(AIR.uHzH.value).lerp(AIR.uHzF.value, 0.4).multiplyScalar(0.85);      // translucent sheets in the roof of the hall
    if (this.lampPool && (this.lampT = (this.lampT || 0) - dt) <= 0) {
      this.lampT = 0.3; if (this.still) this.still = this.still.filter((o) => { const p = o.position; if (p.x || p.y || p.z || o.quaternion.w !== 1 || o.scale.x !== 1 || o.scale.y !== 1) { o.matrixAutoUpdate = true; if (this.fixed) this.fixed = this.fixed.filter((q) => q !== o); return false; } return true; });       // whatever does move after all gets its matrix back
      const low = this.low = g.settings?.quality === 'low' || touchMode; if (this.thinLow !== low) { this.thinLow = low; for (const m of this.K.thin || []) m.castShadow = !low; }      // rails and brackets throw no shadows on phones
      if (this.pbrWas !== surfacesPBR()) { this.pbrWas = surfacesPBR(); setGroundLow([M.ground, M.boulder, M.deadwood], !this.pbrWas); } { const z = Math.max(1, 0.72 / Math.tan((g.camera.fov * PI) / 360)), r = (low ? 0.75 : 1) * z; for (const m of this.K.near || []) { const v = m.userData.vol; m.visible = v ? cam.x > v[0] && cam.y > v[1] && cam.z > v[2] && cam.x < v[3] && cam.y < v[4] && cam.z < v[5] : m.geometry.boundingBox.distanceToPoint(cam) < r * (m.userData.far || 44); } if (M.roomGlow) M.roomGlow.color.setScalar(0.03 + 0.97 * (this.w.indoorLights?.power ?? 1)); }
      { const z = Math.max(1, 0.72 / Math.tan((g.camera.fov * PI) / 360)), r = (low ? 46 : 66) * z; for (const c of g.containers?.list || []) if (c.model) { if (!c.model.userData.dm) dressBox(this.K, c); const d = Math.hypot(c.pos.x - cam.x, (c.pos.y - cam.y) * 1.6, c.pos.z - cam.z), v = d < r, s = d < 17; if (c.model.visible !== v) c.model.visible = v; if (v && c.model.userData.sh !== s) { c.model.userData.sh = s; c.model.traverse((o) => { if (o.isMesh) o.castShadow = s && o.renderOrder !== 2; }); for (const m of c.model.userData.near || []) m.visible = s; } } }
      for (const m of this.props || []) { const d = m.geometry.boundingSphere.center.distanceTo(cam) - m.geometry.boundingSphere.radius; m.visible = d < m.userData.range * Math.max(1, 0.72 / Math.tan((g.camera.fov * PI) / 360)); m.castShadow = d < (low ? 16 : 60); }
      const lamps = (this.w.dmLamps || []).filter((l) => { const q = l[5]; return !q || (cam.x > q[0] && cam.z > q[1] && cam.x < q[2] && cam.z < q[3] && cam.y > q[4] && cam.y < q[5]); }), near = lamps.map((l) => ({ l, d: ((l[0] - cam.x) ** 2 + (l[2] - cam.z) ** 2 + ((l[1] - cam.y) * 1.5) ** 2) * (l[3] ? 0.3 : dark > 0.05 ? 1 : 9) })).filter((e) => e.d < (e.l[3] ? 500 : 3600)).sort((a, b) => a.d - b.d).slice(0, this.lampPool.length).map((e) => e.l);
      for (const s of this.lampPool) s.want = near.includes(s.lamp) ? s.lamp : null;
      for (const l of near) if (!this.lampPool.some((s) => s.want === l)) { const f = this.lampPool.find((s) => !s.want); if (f) f.want = l; }
    }
    if (this.lampT === 0.3 || !this.lpSet) {      // their long reflections on the wet road (dam-road.js)
      this.lpSet = true; const L = (this.w.dmLamps || []).filter((l) => !l[3]).map((l) => [l, Math.hypot(l[0] - cam.x, l[2] - cam.z)]).filter((e) => e[1] < 90).sort((a, b) => a[1] - b[1]); LP.value.forEach((v, i) => { const e = L[i]; if (e) v.set(e[0][0], e[0][1], e[0][2], dark * 15 * clamp((90 - e[1]) / 20, 0, 1)); else v.w = 0; });
    }
    if (this.lampPool) for (const s of this.lampPool) {
      if (s.want !== s.lamp) { s.k = Math.max(0, s.k - dt * 5); if (s.k <= 0) { s.lamp = s.want; if (s.lamp) { const [x, y, z,,,, o] = s.lamp; s.L.position.set(x + (o ? o[0] * 1.3 : 0), y - (s.lamp[9] ?? (o ? 0.6 : 0.3)), z + (o ? o[1] * 1.3 : 0)); } else s.L.position.set(0, -60, 0); } }
      else if (s.lamp) s.k = Math.min(1, s.k + dt * 3);
      s.L.intensity = s.k * (s.lamp?.[3] ? s.lamp[3] * (s.lamp[10] ? (0.22 + 0.78 * dark) * (0.88 + 0.08 * Math.sin(this.t * 8.7) + 0.06 * Math.sin(this.t * 21.3 + 1)) : 1) : (s.lamp?.[6] ? 24 : 60) * (s.lamp?.[8] ?? 1) * dark); if (s.lamp) { s.L.distance = (s.lamp[7] || (s.lamp[3] ? 26 : 22)) + 0.0625; s.L.color.set(s.lamp[4] || '#ffdcae'); }
    }

    // ---- water: river flow, lake ripples, spillway veil, mist
    const fk = this.flowK || 0;
    this.water.update(dt, g.scene, W?.rain, 1 - 0.95 * dk); if (this.lowK < 0.9) this.water.spray(dt, g.effects, cam); this.lampAir(dt, cam, inside); { const s = this.w.sun.shadow, n = this.lowK > 0.98 && inside ? 8 : g.settings?.quality === 'high' ? 1 : 2; GU.uFar.value = g.settings?.quality === 'high' ? 0.016 : 0.005; s.autoUpdate = false; s.needsUpdate = (this.shF = (this.shF || 0) + 1) % n === 0; }      // the sun stands still: its shadow picture every other frame is enough, under ground hardly ever
    { const k = this.lowK, a = this.w.aoK ||= [1, 0.85]; const o = g.settings?.quality === 'high' ? 1 : 0; a[0] = 0.5 * o + (0.8 - 0.5 * o) * k; a[1] = 0.4 * o + (0.65 - 0.4 * o) * k; } GU.uWet.value = damp(GU.uWet.value, W?.rain ? 1 : 0, 1.5, dt);
    const bt = this.w.dmBoat; if (bt) { const f = clamp((fk - 0.45) / 0.5, 0, 1), e = f * f * (3 - 2 * f); bt.G.position.y = lerp(bt.dry, bt.wet, e) + Math.sin(this.t * 1.3) * 0.05 * e; bt.G.rotation.z = bt.tilt * (1 - e) + Math.sin(this.t * 0.9) * 0.03 * e; }

    // ---- ambience
    const A = this.amb, vol = (x, z, r) => clamp(1.4 - Math.hypot(pos.x - x, pos.z - z) / r, 0, 1);
    if ((A.roar -= dt) <= 0) { A.roar = 4.2; const v = vol(0, 6, 150) * lerp(0.45, 1, fk) * lerp(1, 0.4, this.lowK); if (v > 0.02) g.audio.sfx('dm_roar', { pos: _v.set(clamp(pos.x, -12, 12), 2, 8), volume: v }); }
    if ((A.hum -= dt) <= 0) { A.hum = 6; const c = this.w.dmHum || []; for (const h of c) if (Math.hypot(pos.x - h.x, pos.z - h.z) < 34) g.audio.sfx('dm_hum', { pos: _v.set(h.x, h.y, h.z), volume: h.v ?? 1 }); }
    if ((A.river -= dt) <= 0) { A.river = 4; if (pos.z < -14 && pos.y < 8) { const rx = riverX(pos.z); if (Math.abs(pos.x - rx) < 30) g.audio.sfx('dm_river', { pos: _v.set(rx, -0.5, pos.z + rand(-4, 4)) }); } }
    if ((A.drip -= dt) <= 0) { A.drip = rand(2.5, 8); if (this.lowK > 0.5) g.audio.sfx('dm_drip', { pos: _v.set(pos.x + rand(-7, 7), pos.y + 1.5, pos.z + rand(-1, 1)) }); }
    if ((A.misc -= dt) <= 0) {
      A.misc = rand(7, 18);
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

  /**
   * Underground (dam, turbine floor): hands the nearest lamps of the space the camera is in to the materials (LAMPS in dam-ground.js). They work out what
   * the walls throw back and the glow of the damp air, and the direct light of the lamps that have no real light at the moment.
   */
  lampAir(dt, cam, inside) {
    const I = this.w.indoorLights, U = LAMPS, A = this.air ||= { at: -1, k: 0, t: 0, L: null, near: [] }; if (!I) return;
    if (!this.w.haze) {
      this.w.haze = (e, out) => { if (A.at < 0) return 0; for (const l of A.near) if (l.now > 0.05 && !l.day) out.push({ key: l, p: [l.x, l.y, l.z], c: [l.c.r, l.c.g, l.c.b], I: l.now, d: null, r: A.at ? 13 : 9 }); return (A.at ? 0.0008 : 0.0014) * A.k; };
      this.w.handLamps = () => (A.at >= 0 && A.k > 0.5 ? A.near : null);
    }
    if (!A.L) {      // 0 = inside the dam, 1 = turbine floor
      const at = (x, y, z) => (x > PH.x0 && x < PH.x1 && z > PH.z0 && z < PH.z1 && y < 0 ? 1 : x > TOWER_W.x0 && x < TOWER_E.x1 && z > 13 && z < 36.2 && y < CREST ? 0 : -1);
      A.L = [...I.lamps.filter((l) => l.pow !== 0).map((l) => ({ l, x: l.x, y: l.y - (l.drop ?? 0.15), z: l.z, p: (l.pow ?? 1) * 22, c: new THREE.Color(l.col || '#ffd9a8'), d: l.decay ?? 2, r: 9 })), ...(this.w.dmLamps || []).filter((l) => l[3]).map((l) => ({ l, x: l[0], y: l[1] - (l[9] ?? 0.3), z: l[2], p: l[3] * (l[0] > TOWER_E.x0 && l[0] < TOWER_E.x1 && l[2] > TOWER_E.z0 - 1 ? 0.55 : 1), c: new THREE.Color(l[4] || '#ffdcae'), d: 1.7, r: l[7] || 26, dm: true }))].filter((e) => (e.at = at(e.x, e.y, e.z)) >= 0); for (const s of [-1, 1]) A.L.push({ l: { own: true }, x: s * ADIT_X, y: GAL_LO + 1.3, z: 12.7, p: 0, c: new THREE.Color('#cfe0f2'), d: 1.35, r: 40, at: 0, day: true });      // the two portals: daylight, seen as one large soft lamp
    }
    const want = !inside ? -1 : cam.z < 0 ? 1 : 0; if (want !== A.at) { A.k = Math.max(0, A.k - dt * 5); if (A.k <= 0) { A.at = want; A.t = 0; } } else if (want >= 0) A.k = Math.min(1, A.k + dt * 4);
    this.shadeLamps(A, cam); U.uPtK.value = 1 - A.k; this.airB = 0; if (A.at < 0) { U.uLmN.value = 0; U.uPtK.value = 1; return; }
    if ((A.t -= dt) <= 0) {
      A.t = 0.2; const n = this.low ? 4 : 8, D = A.L.filter((e) => e.at === A.at).map((e) => { e.q = Math.hypot(e.x - cam.x, (e.y - cam.y) * 2.6, e.z - cam.z) + (A.at === 0 && (Math.abs(e.x) > 29) !== (Math.abs(cam.x) > 29) ? 22 : 0); return e; }).sort((a, b) => a.q - b.q); A.edge = D[n]?.q ?? 1e3; A.near = D.slice(0, n);
    }
    const on = I.power, hz = AIR.uHzH.value, sky = Math.min(1, (hz.r + hz.g + hz.b) / 1.6); this.sky = sky; let bn = 0; _bc.setRGB(0, 0, 0); U.uLmN.value = A.near.length; U.uLmK.value.set(this.game.post?.fx?.haze?.on ? 0 : (A.at ? 0.0008 : 0.0014) * A.k, (A.at ? 0.27 : 0.25) * A.k, 0.009 * A.k);
    A.near.forEach((e, i) => {
      const x = I.t * 9 + (e.l.ph || 0), f = e.l.flk && Math.sin(x) * Math.sin(x * 2.7) > 0.55 ? 0.25 : 1, ly = this.shade ? this.shade.layer(e) : -1; const nw = performance.now(); e.w0 = ly >= 0 ? 0 : e.w0 || nw; e.sk = damp(e.sk || 0, ly >= 0 || !this.shade || nw - e.w0 > 1500 ? 1 : 0, 6, dt);      // a slow machine takes long to draw the shadows of a lamp: after 1.5 s it burns without them rather than leaving the place black
      U.uLs.value[i] = ly;
      const p = (e.day ? 15 * sky * (cam.y < 9 ? 1 : 0) : e.p) * f * (e.dm || e.l.own ? 1 : on) * clamp((A.edge - e.q) / (A.edge * 0.25), 0, 1) * e.sk, r2 = (e.x - cam.x) ** 2 + (e.y - cam.y) ** 2 + (e.z - cam.z) ** 2, bb = p * (0.62 / (2.4 + r2) + 0.078 * Math.exp(-0.1 * Math.sqrt(r2))); bn += bb; _bc.r += e.c.r * bb; _bc.g += e.c.g * bb; _bc.b += e.c.b * bb;
      U.uLm.value[i].set(e.x, e.y, e.z, p); U.uLc.value[i].copy(e.c); e.now = p; U.uLd.value[i].set(A.k, e.d, e.r);
    });
    this.roomPictures(A);
    if (bn > 0) { this.airB = bn * U.uLmK.value.y * PI; _bc.multiplyScalar(1 / bn); }
  }

  /** Pictures of the rooms under ground for what the wet floors mirror outside the screen (fx/wet.js). Taken while one is there, when its lamps have their shadows. */
  roomPictures(A) {
    const g = this.game, P = this.w.probes, U = LAMPS; if (!P || A.at < 0 || A.k < 0.99 || this.lowK < 0.97) return; const pw = this.w.indoorLights.power;
    if (this.prW === undefined || Math.abs(pw - this.prW) > 0.2) { this.prW = pw; P.list.forEach((q) => { q.ask = false; }); }
    if (!P.queue.length) { const e = g.camera.position, near = P.list.filter((q) => q.at === A.at && !q.ask && Math.hypot(q.p[0] - e.x, (q.p[1] - e.y) * 2, q.p[2] - e.z) < 32), q = near.find((s) => this.lampsAt(A, s.p).every((l) => l.day || !this.shade || this.shade.layer(l) >= 0)); if (q) { q.ask = true; P.refresh((s) => s === q); } }
    if (!P.queue.length || (this.prF = (this.prF || 0) + 1) % 5) return;      // a face costs as much as a small frame: one every fifth frame, a room takes half a second
    let old = null; const hide = []; P.update(g.renderer, g.scene, g.camera.position, (q) => {
      old = { n: U.uLmN.value, m: U.uLm.value.map((v) => v.clone()), c: U.uLc.value.map((v) => v.clone()), d: U.uLd.value.map((v) => v.clone()), s: [...U.uLs.value], k: U.uLmK.value.x }; const L = this.lampsAt(A, q.p); U.uLmN.value = L.length; U.uLmK.value.x = A.at ? 0.0008 : 0.0014;
      L.forEach((e, i) => { U.uLm.value[i].set(e.x, e.y, e.z, e.day ? 15 * this.sky : e.p * (e.dm || e.l.own ? 1 : pw)); U.uLc.value[i].copy(e.c); U.uLd.value[i].set(1, e.d, e.r); U.uLs.value[i] = this.shade ? this.shade.layer(e) : -1; });
      for (const b of g.bots?.bots || []) if (b.m?.root?.visible) { b.m.root.visible = false; hide.push(b.m.root); } this.prB = this.water.busy; this.water.busy = true; for (const m of this.K.near) { const v = m.userData.vol; if (v) { const s = q.p[0] > v[0] && q.p[1] > v[1] && q.p[2] > v[2] && q.p[0] < v[3] && q.p[1] < v[4] && q.p[2] < v[5]; if (s && !m.visible) { m.visible = true; (this.prV ||= []).push(m); } } }
    }, () => { for (const o of hide) o.visible = true; for (const m of this.prV || []) m.visible = false; this.prV = null; this.water.busy = this.prB; U.uLmN.value = old.n; U.uLmK.value.x = old.k; old.m.forEach((v, i) => { U.uLm.value[i].copy(v); U.uLc.value[i].copy(old.c[i]); U.uLd.value[i].copy(old.d[i]); U.uLs.value[i] = old.s[i]; }); });
  }
  lampsAt(A, p) { return A.L.filter((e) => e.at === A.at && (e.day || e.p > 0)).map((e) => [Math.hypot(e.x - p[0], (e.y - p[1]) * 2.6, e.z - p[2]), e]).sort((a, b) => a[0] - b[0]).slice(0, this.low ? 4 : 8).map((e) => e[1]); }

  /** Shadow pictures of the lamps near the player (dam-lampshade.js): drawn before one gets there, one face a frame. */
  shadeLamps(A, cam) {
    const g = this.game, r = g.renderer; if (this.low || !r) { this.shade?.dispose(); this.shade = null; LAMPS.tLs.value = blankShade(); return; }
    if (!this.shade) { this.shade = new LampShade(28); LAMPS.tLs.value = this.shade.texture; } const S = this.shade;
    if ((this.shT = (this.shT || 0) - 1) <= 0) { this.shT = 12; const d = (e) => Math.hypot(e.x - cam.x, (e.y - cam.y) * 1.6, e.z - cam.z); this.shWant = A.L.filter((e) => (e.day || e.p > 0) && d(e) < 42).map((e) => [d(e) - (A.near.includes(e) ? 100 : 0), e]).sort((a, b) => a[0] - b[0]).slice(0, 24).map((e) => e[1]); }
    S.update(r, g.scene, this.shWant, (e) => this.onlyBuilt(e), A.at >= 0 && A.near.some((e) => S.layer(e) < 0 && !e.day) ? 3 : 1);
  }
  /** Leaves only what is built in near this lamp in the picture; returns the way back. */
  onlyBuilt(e) {
    const w = this.w, sc = this.game.scene, was = []; if (this.occN !== w.objects.children.length) { this.occN = w.objects.children.length; const b = new THREE.Box3(); this.occ = []; w.objects.children.forEach((o) => { const m = o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) && o.material; if (!m || m.transparent || m.isMeshBasicMaterial || m.isShaderMaterial || o.renderOrder >= 1 || o === w.sky || o.userData.noShade) return; o.geometry.boundingBox || o.geometry.computeBoundingBox(); this.occ.push([o, b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).clone()]); }); }
    const set = (o, v) => { if (o.visible !== v) { was.push([o, o.visible]); o.visible = v; } }, p = _v2.set(e.x, e.y, e.z); for (const o of sc.children) set(o, o === w.objects); for (const o of w.objects.children) set(o, false); for (const [o, b] of this.occ) if (o.parent === w.objects && b.distanceToPoint(p) < 24) set(o, true);
    const wb = this.water.busy; this.water.busy = true; return () => { this.water.busy = wb; for (let i = was.length - 1; i >= 0; i--) was[i][0].visible = was[i][1]; };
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
    { x: 49.4, y: BASE + 0.02, z: -71.9, yaw: W, kind: 'drifter', p: 0.45, arc: 1.2 },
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
  const c = cv.getContext('2d'), rx = (x) => mv.wx(x), rz = (z) => mv.wz(z), E = HALF + 8;
  { const n = Math.min(1024, cv.width), im = document.createElement('canvas'); im.width = im.height = n; const q = im.getContext('2d'), I = q.createImageData(n, n), D = I.data, step = 2, N = Math.ceil((2 * E) / step) + 3, G = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) G[j * N + i] = groundY(-E + i * step, -E + j * step);
    const hs = (x, z) => { const u = clamp((x + E) / step, 0, N - 2.001), v = clamp((z + E) / step, 0, N - 2.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * N + i; return (G[k] * (1 - f) + G[k + 1] * f) * (1 - g) + (G[k + N] * (1 - f) + G[k + N + 1] * f) * g; };      // the height grid read smoothly: contour lines are lines, not steps
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = -E + ((i + 0.5) / n) * 2 * E, z = -E + ((j + 0.5) / n) * 2 * E, h = hs(x, z), o = (j * n + i) * 4; let r, g, b, a = 0.8;
      const lake = z > DAM.z1 && h < LAKE, riv = z < -17 && h < -0.75; if (lake || riv) { const deep = clamp(((lake ? LAKE : -0.75) - h) / (lake ? 14 : 2), 0, 1), rim = deep < 0.05 ? 22 : 0; r = 60 - deep * 16 + rim; g = 104 - deep * 20 + rim; b = 126 - deep * 20 + rim; a = 0.7; }
      else { const sx = hs(x + 2, z) - hs(x - 2, z), sz = hs(x, z + 2) - hs(x, z - 2), sh = clamp(0.5 + (sx - sz) * -0.07, 0, 1), t = clamp(h / 60, 0, 1), g0 = 40 + t * 46 + sh * 36, m = Math.hypot(sx, sz) / 4 + 0.02, d = Math.abs(((h / 6) % 1 + 1.5) % 1 - 0.5) * 6 / m, major = Math.abs(((h / 30) % 1 + 1.5) % 1 - 0.5) * 30 / m, ln = Math.max(clamp(1 - d / 0.42, 0, 1) * 0.42, clamp(1 - major / 0.75, 0, 1) * 0.7) * clamp(m * 14, 0, 1) * clamp((h - 2.5) / 2, 0, 1); r = g0 * 0.86 * (1 - ln); g = g0 * (1 - ln); b = g0 * 0.7 * (1 - ln); }
      D[o] = r; D[o + 1] = g; D[o + 2] = b; D[o + 3] = a * 255; }
    q.putImageData(I, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(im, rx(-E), rz(-E), rx(E) - rx(-E), rz(E) - rz(-E)); }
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
    ['天端道路 EL36', 24, 47], ['減勢工', 0, -4], ['管理事務所', -98, 30], ['東の広場', 82, 34], ['取水塔', 50, 58], ['貯水池', 0, 92],
    ['艇庫', -84, 80], ['西の県道・灰沢隧道', -112, 52], ['西道路', -122, -20], ['職員宿舎', -90, -70], ['旧小学校', -86, -40], ['神社', -92, -118], ['資材置き場', -40, -44],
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
    const marks = [[33, 33, '階段塔'], [-33, 33, '昇降機'], [ADIT_X, 12, '横坑'], [-ADIT_X, 12, '横坑'], [78, -58, '階段'], [-57, -25, '階段'], [-98, -106, '石段']];
    for (const [x, z, t] of marks) {
      const px = rx(x), pz = rz(z);
      c.fillStyle = 'rgba(0,0,0,0.7)'; c.beginPath(); c.arc(px, pz, 4.5, 0, PI * 2); c.fill();
      c.strokeStyle = '#d8b040'; c.lineWidth = 1.3; c.beginPath(); c.arc(px, pz, 4.5, 0, PI * 2); c.stroke();
      const left = x < 0 && x > -30; c.textAlign = left ? 'right' : 'left'; mv.label(c, t, px + (left ? -7 : 7), pz + 4, '#e0c070');      // west of the river: text away from the crowded middle
    }
    c.textAlign = 'left';
    mv.label(c, '監査廊', rx(9), rz(15), '#8fc8e8'); mv.label(c, '上段 EL20（階段塔・昇降機）', rx(9), rz(15) + 13, '#8fc8e8'); mv.label(c, '下段 EL4（横坑から）', rx(9), rz(15) + 26, '#8fc8e8');
    mv.label(c, '谷底 EL0', rx(-6), rz(-90), '#b8c8a0'); mv.label(c, '湖面 EL31', rx(-20), rz(110), '#8fb8d0');
    const rt = g?.world?.rt;
    if (rt && g.world.dmGatePanel) { const p = g.world.dmGatePanel; mv.label(c, rt.flood === 'on' ? '放流中' : rt.flood === 'siren' ? '放流警報' : '放流操作盤', rx(p.x) + 9, rz(p.z) + 12, rt.flood === 'idle' ? '#e0c890' : '#ffb060'); }
    if (rt && g.world.dmPower) { const p = g.world.dmPower; mv.label(c, rt.power ? '所内電源：投入済み' : '所内電源', rx(p.x) + 6, rz(p.z) - 6, rt.power ? '#b8e08a' : '#e0c890'); }
    if (mv.size >= 640) {      // key to the signs that only this map has
      const L = [['ring', '条件つき脱出'], ['dot', '階段・昇降機・横坑'], ['dash', '堤体の中の通路']], w = 132, h = 14 + L.length * 16, x0 = 34, y0 = mv.size - h - 34; c.fillStyle = 'rgba(10,14,12,0.78)'; c.fillRect(x0, y0, w, h); c.strokeStyle = 'rgba(200,190,150,0.35)'; c.lineWidth = 1; c.strokeRect(x0, y0, w, h); c.font = '600 10.5px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
      L.forEach(([k, t], i) => { const y = y0 + 15 + i * 16, x = x0 + 14; c.setLineDash(k === 'ring' ? [3, 3] : k === 'dash' ? [4, 3] : []); c.strokeStyle = k === 'ring' ? 'rgba(190,190,180,0.95)' : k === 'dot' ? '#d8b040' : 'rgba(120,190,230,0.95)'; c.lineWidth = 1.4; c.beginPath(); if (k === 'dash') { c.moveTo(x - 8, y); c.lineTo(x + 8, y); } else c.arc(x, y, k === 'ring' ? 6 : 4, 0, PI * 2); c.stroke(); c.setLineDash([]); c.fillStyle = '#c9c6b8'; c.fillText(t, x + 14, y + 4); });
    }
    c.restore();
  },
};

export { PADS, GAL_LO, GAL_UP, CREST, BASE };
