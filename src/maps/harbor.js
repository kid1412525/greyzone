// ============================================================
// GREYZONE — 灰浦港 / HAIURA HARBOR (fourth map).
// A fishing port and container berth at low tide, 240 m square.
//  • Quay level (y 0): fishing village alleys (NW), warehouses + cold store (N), container terminal
//    with two gantry cranes (NE / quay apron), fish market hall, harbour office, east fuel pier,
//    boat yard, the south breakwater with the lighthouse at its head.
//  • Tidal flat (y ≈ −1.7 … −2.8): the drained harbour basin below the quay walls — beached boats,
//    shallow water towards the mouth. Reached by slipways / quay steps / collapsed quay; where the
//    mud is high enough the quay wall can be mantled. Bots only use the ramps.
//  • The cargo ship 「第八灰浦丸」 lies aground along the main quay: main deck 1.2 m above the quay
//    (two gangway ramps), deckhouse with three levels (mess / cabins + captain's cabin / bridge),
//    and a lower deck (engine room + two holds) entered by companionways, the open hatches or the
//    hull breach on the basin side.
//  • Files: this one = constants, height profile, ground / water, runtime, map data;
//    harbor-port.js = everything on land + the flats; harbor-ship.js = the ship;
//    harbor-kit.js = materials + merged detail meshes.
// Bots: the regular NavGrid is a single layer evaluated at y 0. HarborRuntime.fixNav() re-evaluates
// every cell at its own ground level (quay 0, flats, ramps, ship deck) and closes the cells along
// the quay / deck edges, so bots path between the levels over the ramps only. The ship's lower
// deck has its own NavGrid (same trick as the metro underground): its crew never leaves it.
// Upper floors, the crane and the lighthouse use guard posts (src/guard-posts.js).
// ============================================================
import { weatherSurface } from '../surface-fx.js';
import * as THREE from 'three';
import { createNoise2D, mulberry32 } from '../noise.js';
import { clamp, damp, lerp, rand, pick, shuffle, glowTexture } from '../utils.js';
import { registerSurface } from '../surfaces.js';
import { lightVolumeShader } from '../light-volume.js';
import { NavGrid } from '../physics.js';
import { Bot } from '../bots.js';
import { POSTS } from '../guard-posts.js';
import { registerSfx } from '../audio.js';
import { ITEMS, LOOT_TABLES } from '../items.js';
import { HarborKit } from './harbor-kit.js';
import { buildPort } from './harbor-port.js';
import { buildShip } from './harbor-ship.js';

export const HB_HALF = 120;
export const DECK = 1.2;            // ship main deck
export const HOLD = DECK - 3.4;     // ship lower deck (−2.2)
export const WATER = -2.35;         // low-tide water level
export const MUD0 = -1.7;           // tidal flat next to the main quay
const PI = Math.PI;

const R = (x0, z0, x1, z1) => ({ x0, z0, x1, z1 });
export const inR = (r, x, z) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1;

// ---- land (quay level). Everything else inside the map is the harbour basin.
export const LAND = [
  R(-160, -160, 160, 10),      // the town + main quay
  R(-160, 10, -96, 104),       // west shore (boat yard)
  R(-96, 90, 74, 100),         // south breakwater
  R(58, 84, 74, 100),          // breakwater head (lighthouse)
  R(92, 10, 160, 104),         // east pier
];
// ---- the ship (stern at −x, bow at +x), lying against the main quay
export const SHIP = { x0: -6, x1: 68, z0: 10, z1: 24, zc: 17 };
export const LOWER = R(2, 11, 56, 23);                    // lower deck footprint (engine room + holds)
export const HATCH = [R(21, 14, 33, 20), R(41, 14, 53, 20)];   // open cargo hatches (aft, fore)
export const STAIR_H2 = R(18.2, 12.6, 19.8, 17.4);        // companionway deck → aft hold
export const STAIR_ENG = R(6.6, 21.2, 11.4, 22.8);        // deckhouse → engine room
export const BREACH = { x0: 45, x1: 49, z: 24 };          // hole in the basin-side hull (fore hold)
const shipHalf = (x) => (x < 58 ? 7 : x < 62 ? 5.6 : x < 65 ? 4 : x < 67 ? 2.4 : 1);
export const inShip = (x, z) => x >= SHIP.x0 && x < SHIP.x1 && Math.abs(z - SHIP.zc) < shipHalf(x);

// ---- ramps between the levels: height runs linearly from `a` (low coordinate) to `b` along `axis`; 'm' = mud level there
export const RAMPS = [
  { name: '船揚場スロープ', r: R(-92, 10, -84, 26), axis: 'z', a: 0, b: 'm' },
  { name: '魚市場前の石段', r: R(-20, 10, -16, 14), axis: 'z', a: 0, b: 'm', steps: true },
  { name: '崩れた岸壁', r: R(74, 10, 80, 17), axis: 'z', a: 0, b: 'm', rubble: true },
  { name: '防波堤の斜路', r: R(-40, 83, -34, 90), axis: 'z', a: 'm', b: 0 },
  { name: '東突堤の石段', r: R(88, 50, 92, 54), axis: 'x', a: 'm', b: 0, steps: true },
  { name: '西岸の浜', r: R(-96, 58, -89, 70), axis: 'x', a: 0, b: 'm' },
  { name: '舷梯（後部）', r: R(16, 7, 19, 10), axis: 'z', a: 0, b: DECK, gang: true },
  { name: '舷梯（前部）', r: R(35, 7, 38, 10), axis: 'z', a: 0, b: DECK, gang: true },
];
export const UNDER = { ramp: R(-24, -108, -16, -100), flat: R(-24, -126, -16, -108), y: -2.0, water: -1.35 };
RAMPS.push({ name: 'アンダーパス', r: UNDER.ramp, axis: 'z', a: UNDER.y, b: 0, road: true });

const nz = createNoise2D(4107);
/** Basin floor (continuous everywhere, also under the land where it is hidden). */
export function basinH(x, z) {
  const d = clamp((z - 10) / 80, 0, 1) * 0.55 + clamp((x + 30) / 120, 0, 1) * 0.6;
  let h = MUD0 - Math.min(1.1, d) + nz(x * 0.09, z * 0.09) * 0.09;
  if (z > 100) h -= clamp((z - 100) / 12, 0, 1) * 3.2;                     // open sea drops away
  const bd = Math.hypot(x - 47, z - 25);                                   // silt fan at the hull breach = lower-deck level
  if (bd < 7) h = lerp(HOLD + 0.02, h, clamp((bd - 3) / 4, 0, 1));
  return h;
}
const isLand = (x, z) => { for (const r of LAND) if (inR(r, x, z)) return true; return false; };
const rampH = (q, x, z) => {
  const r = q.r, t = q.axis === 'z' ? (z - r.z0) / (r.z1 - r.z0) : (x - r.x0) / (r.x1 - r.x0);
  const a = q.a === 'm' ? basinH(q.axis === 'z' ? x : r.x0, q.axis === 'z' ? r.z0 : z) : q.a;
  const b = q.b === 'm' ? basinH(q.axis === 'z' ? x : r.x1, q.axis === 'z' ? r.z1 : z) : q.b;
  return lerp(a, b, t);
};

/** Ground height for this map (registered with terrain.js). */
export function harborHeight(x, z) {
  if (inShip(x, z)) return inR(LOWER, x, z) || (z >= 23 && x >= BREACH.x0 && x < BREACH.x1) ? HOLD : DECK;
  for (const q of RAMPS) if (inR(q.r, x, z)) return rampH(q, x, z);
  if (inR(UNDER.flat, x, z)) return UNDER.y;
  if (isLand(x, z)) return 0;
  return basinH(x, z);
}
/** Level the ground nav evaluates a cell at (the ship counts as its main deck). */
const navLevel = (x, z) => (inShip(x, z) ? DECK : harborHeight(x, z));
/** Is the camera / a point below the ship's main deck? */
export const inLowerDeck = (x, z, y) => y < DECK - 0.5 && inR(LOWER, x, z);

// ------------------------------------------------------------ keycards of this map (three tiers, low → high)
// `map` = the map they belong to (per-map drop weighting keys on it).
export const HB_KEYS = {
  kc_hb_cold: {
    name: '冷凍室カード〈青〉', short: '青カード', type: 'key', card: true, map: 'harbor', tier: 1, w: 1, h: 1, uses: 200, price: 160000, buyMul: 2.2,
    opens: 'hb_freezer', opensName: '冷凍倉庫 冷凍室', area: '灰浦港', color: '#3a78c0',
    desc: '灰浦港・冷凍倉庫の冷凍室に対応する認証カード〈下位〉。凍ったままの医薬品と漁協の裏金庫が残っているという。',
  },
  kc_hb_bond: {
    name: '保税庫カード〈黄〉', short: '黄カード', type: 'key', card: true, map: 'harbor', tier: 2, w: 1, h: 1, uses: 160, price: 480000, buyMul: 2.2,
    opens: 'hb_bonded', opensName: '港湾事務所 保税庫', area: '灰浦港', color: '#d8b830',
    desc: '灰浦港・港湾事務所の西にある保税庫の認証カード〈中位〉。税関が差し押さえた密輸品と武器が封印されたまま眠る。',
  },
  kc_hb_capt: {
    name: '船長室カード〈赤〉', short: '赤カード', type: 'key', card: true, map: 'harbor', tier: 3, w: 1, h: 1, uses: 100, price: 1450000, buyMul: 2.2,
    opens: 'hb_captain', opensName: '第八灰浦丸 船長室', area: '灰浦港', color: '#c03030',
    desc: '座礁した貨物船「第八灰浦丸」の船長室を開く最上位カード〈上位〉。密輸船長「黒潮」の金庫と積荷の上前が集められている。',
  },
};
const HB_KEY_DROPS = {
  jacket: [['kc_hb_cold', 0.12]],
  filing: [['kc_hb_cold', 0.3], ['kc_hb_bond', 0.06]],
  toolbox: [['kc_hb_cold', 0.06]],
  computer: [['kc_hb_bond', 0.07], ['kc_hb_capt', 0.02]],
  safe: [['kc_hb_bond', 0.2], ['kc_hb_capt', 0.05]],
};
for (const [id, d] of Object.entries(HB_KEYS)) if (!ITEMS[id]) ITEMS[id] = d;
for (const [table, list] of Object.entries(HB_KEY_DROPS)) {
  const t = LOOT_TABLES[table];
  if (t) for (const e of list) if (!t.items.some((x) => x[0] === e[0])) t.items.push(e);
}

// ------------------------------------------------------------ ambience (positional one-shots)
registerSfx('hb_wave', {   // slow wash of a small wave on mud / stone
  prio: 1, reverb: 0.25, gain: 0.55, vary: 0.1, ref: 14,
  fn(v, t, p) { v.nb(t, { type: 'lowpass', f: 520 * p, q: 0.6, a: 0.9, d: 1.9, g: 0.3 }); v.nb(t + 0.7, { f: 1900 * p, q: 0.7, a: 0.5, d: 1.4, g: 0.06 }); },
});
registerSfx('hb_gull', {   // a gull, somewhere over the basin
  prio: 1, reverb: 0.35, gain: 0.4, vary: 0.12, ref: 22,
  fn(v, t, p) { for (let i = 0; i < 3; i++) v.tone(t + i * 0.34, { type: 'triangle', f: (2300 - i * 120) * p, f2: (1500 - i * 80) * p, a: 0.03, d: 0.24, g: 0.16 - i * 0.03 }); },
});
registerSfx('hb_bell', {   // channel-buoy bell
  prio: 1, reverb: 0.4, gain: 0.45, vary: 0.03, ref: 26,
  fn(v, t, p) { for (const [f, g] of [[640, 0.2], [1286, 0.1], [1930, 0.05]]) v.tone(t, { f: f * p, a: 0.003, d: 2.2, g }); },
});
registerSfx('hb_creak', {  // the stranded hull settling
  prio: 1, reverb: 0.3, gain: 0.5, vary: 0.15, ref: 14,
  fn(v, t, p) { v.tone(t, { type: 'sawtooth', f: 74 * p, f2: 52 * p, a: 0.3, d: 1.3, g: 0.14 }); v.nb(t + 0.2, { f: 420 * p, q: 6, a: 0.2, d: 0.9, g: 0.12 }); },
});

// ------------------------------------------------------------ materials (created once, shared by rebuilds)
let MATS = null;
/** Tileable ripples of a sheltered basin (normal map from a sum of waves; repeats every 9 m, drifts in HarborRuntime.update). */
function ripples() {
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d'), im = c.createImageData(N, N), W = [], R = mulberry32(515);
  for (let i = 0; i < 26; i++) { const kx = Math.round((R() - 0.35) * 26), ky = Math.round((R() - 0.5) * 22); if (kx || ky) W.push([kx, ky, R() * 6.283, 1 / (2 + Math.hypot(kx, ky))]); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let dx = 0, dy = 0; for (const [kx, ky, p, a] of W) { const q = Math.cos((kx * x + ky * y) / N * 6.283 + p) * a; dx += q * kx; dy += q * ky; }
    const nx = -dx * 0.16, ny = -dy * 0.16, l = 1 / Math.hypot(nx, ny, 1), i = (y * N + x) * 4; im.data[i] = (nx * l * 0.5 + 0.5) * 255; im.data[i + 1] = (ny * l * 0.5 + 0.5) * 255; im.data[i + 2] = (l * 0.5 + 0.5) * 255; im.data[i + 3] = 255;
  }
  c.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

/** Sheltered water at low tide: two sets of ripples drifting across each other, flat where it only just covers the mud; the vertex alpha carries the depth. */
const SEA_T = { value: 0 };
function seaMat() {
  const m = new THREE.MeshStandardMaterial({ color: '#1b2422', roughness: 0.075, metalness: 0, transparent: true, vertexColors: true, depthWrite: false, normalMap: ripples(), normalScale: new THREE.Vector2(0.20, 0.20) });
  m.onBeforeCompile = (sh) => {
    lightVolumeShader(sh); sh.uniforms.uSeaT = SEA_T;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSeaT;').replace('#include <normal_fragment_maps>', `
      { vec2 P = vNormalMapUv * 9.0, w1 = texture2D( normalMap, P / 23.0 ).xy, w2 = texture2D( normalMap, P.yx / 41.0 + 0.3 ).xy, Q = P + ( w1 + w2 - 1.0 ) * 1.9; float pw = max( fwidth( P.x ), fwidth( P.y ) ), k = 2.7; vec2 s = vec2( 0.0 );
        for ( int i = 0; i < 7; i ++ ) { if ( pw * k > 1.7 ) break; float a = 0.55 + 1.15 * sin( float( i ) * 2.4 + 0.7 ); vec2 d = vec2( cos( a ), sin( a ) ); s += d * cos( dot( d, Q ) * k + sqrt( 9.8 * k ) * uSeaT + float( i ) * 1.9 ) * 0.052 * ( 1.0 - smoothstep( 0.5, 1.7, pw * k ) ); k *= 1.52; }   // wind sea of a sheltered harbour, 2.3 m down to 19 cm
        s *= mix( 0.30, 1.35, smoothstep( 0.40, 0.62, texture2D( normalMap, P / 97.0 + 0.6 ).x ) );      // cat's paws: the breeze only touches some of it
        #ifdef USE_COLOR_ALPHA
          s *= smoothstep( 0.05, 0.75, vColor.a );
        #endif
        normal = normalize( ( viewMatrix * vec4( normalize( vec3( s.x, 1.0, - s.y ) ), 0.0 ) ).xyz ); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( roughnessFactor, 0.20, clamp( vViewPosition.z / 110.0, 0.0, 1.0 ) );');   // waves too small to draw make the glitter wider
  };
  m.name = 'puddle: sea'; m.customProgramCacheKey = () => 'gz-harbor-sea'; return m;   // (the name tells tools/loot-audit.mjs that a crate may stand in it)
}

function mats(w) {
  if (!MATS) {
    MATS = {
      ground: new THREE.MeshStandardMaterial({ vertexColors: true, map: w.M.slab.map.clone(), roughness: 0.95 }),   // a copy: a texture carries one surface set only
      mud: new THREE.MeshStandardMaterial({ vertexColors: true, map: w.M.ground.map.clone(), roughness: 0.5, metalness: 0.05 }),
      water: seaMat(),
    };
    registerSurface(MATS.ground, 'slab', { uvm: 6, tint: [4.5, 4.4, 4.2] }); weatherSurface(MATS.ground, 'slab');
    registerSurface(MATS.mud, 'ground', { uvm: 8, tint: [1.42, 1.38, 1.42], normal: 0.5 }); weatherSurface(MATS.mud, 'mud');
  }
  w.M.hb_ground = MATS.ground;
  return MATS;
}

// ============================================================ build
/** Build the whole map into World `w` (called from the World constructor). */
export function buildHarbor(w) {
  const M = mats(w);
  const K = new HarborKit(w);
  const rt = new HarborRuntime(w);
  w.half = HB_HALF;
  w.rt = rt;
  w.mapView = MAP_VIEW;

  w.skyOver = { night: { top: '#04070e', horizon: '#283853', fog: '#151e2d', bg: '#151e2d', clearHorizon: '#2c3e5c', clearFog: '#18222f', hemi: 1.05, sunI: 0.75, env: 0.09 } };
  // the sun stands over the sea to the south-west: cranes and boats against the light, warm walls when one comes back from the flats
  w.sunOver = { day: { sunDir: [-0.62, 0.40, 0.67], skySun: [-0.62, 0.22, 0.67] }, dusk: { sunDir: [-0.86, 0.15, 0.48], skySun: [-0.86, 0.06, 0.48] } };
  w.softSun = [0.42, 15];      // under the closed sky hardly a shadow with an edge (src/postfx.js)
  // standing water: the coast road, the aprons, the hosed-down floor of the fish market, leaks in the two warehouses, the lower deck
  w.damp = { haze: 1.2, near: 22, areas: [
    [-119, -46, 119, -34, 0.20, { flow: [1, -35.2, 2.2, 1.5] }], [-96, -6, -20, 9.4, 0.22, { flow: [1, 7.4, 1.9, 1.5] }], [-52, 2.2, -41, 7.0, 0.44, { edge: [2.6, 0.3, 2.6, 2.4] }], [-18, -8, 90, 9.4, 0.22, { flow: [1, 1.6, 2.4, 1.5] }], [-20, -33, 58, -9, 0.20, { flow: [1, -21, 3, 1.5] }], [40, -64, 118, -47, 0.20, { flow: [1, -55, 2.6, 1.5] }], [58, -112, 74, -65, 0.20, { flow: [2, 66, 2.2, 1.5] }], [88, -112, 100, -65, 0.20, { flow: [2, 94, 2, 1.5] }], [42, -33, 64, -9, 0.45],
    [-118, -100, -50, -94, 0.22, { flow: [1, -97, 1.6, 1.5] }], [-98, -92, -50, -79, 0.48], [-94, -66, -50, -47, 0.20, { flow: [1, -56, 2.6, 1.5] }], [-49.5, -61.6, -28.4, -47, 0.28, { edge: 1.2, flow: [1, -59.6, 1.8, 1.3] }], [-40.6, -61.6, -33.6, -56.2, 0.44, { edge: [2, 0.3, 2, 2.6] }], [-28, -92, -11, -47, 0.20, { flow: [2, -20, 2.2, 1.5] }], [94, 12, 99, 100, 0.47], [101, 72, 118, 100, 0.45], [-106, 12, -97.5, 100, 0.20, { shine: 0.18, flow: [2, -99.4, 1.8, 1.4] }], [20.6, -66.5, 38.4, -52, 0.30, { edge: 1.6, flow: [1, -63.6, 1.5, 1.3], keep: 0.6 }],      // 第二冷蔵庫: a film along the gutter, and the hollows the lorries wore into the concrete stand full
    [25.0, -62.9, 32.6, -57.4, 0.44, { pool: 1.1, keep: 0.75 }], [20.9, -64.5, 25.9, -62.7, 0.30, { pool: 1.1, keep: 0.7 }], [31.0, -64.6, 36.6, -62.8, 0.32, { pool: 1.1, keep: 0.7 }], [21.6, -60.6, 25.6, -56.4, 0.32, { pool: 1.3, keep: 0.55 }], [31.4, -59.0, 35.0, -54.6, 0.34, { pool: 1.3, keep: 0.55 }], [26.8, -67.5, 30.9, -64.6, 0.20, { pool: 1.2, keep: 0.6 }], [-96, 91, 57, 96, 0.47],
    [-57.5, -27.5, -28.3, 1.6, 0.60, { y: 0.048, in: 1, edge: 0.8, shine: 0.9 }], [-9.5, -92, 11.5, -64.5, 0.50, { y: 0.048, in: 1 }], [18.5, -84, 39.5, -68.5, 0.52, { y: 0.048, in: 1 }]],
  rooms: [[-58, 0, -28, -28, 5.5, 2, -42, 1.8, -10], [-10, 0, -100, 12, 7, -64, 1, 1.8, -76], [18, 0, -84, 40, 5.4, -68, 29, 1.8, -74]] };

  ground(w, K, M);
  buildPort(w, K, rt);
  buildShip(w, K, rt);
  K.finish();

  w.extracts = [
    { name: '西の海岸道路', x: -118.5, z: -40, r: 3.5 },
    { name: '東の臨港ゲート', x: 118.5, z: -40, r: 3.5 },
    { name: '東突堤の作業艇', x: 106, z: 97.5, r: 3 },
    { name: '干潟の排水トンネル', x: -74, z: 12.2, y: MUD0 - 1.5, r: 2.6, noLamp: true },
  ];
  const SP = [
    ['西の海岸道路', -112, -36], ['漁村の北はずれ', -108, -111.5], ['アンダーパス前', -20, -92], ['倉庫裏', 4, -106],
    ['コンテナヤード北東', 104, -104], ['臨港ゲート脇', 110, -30], ['東突堤', 108, 78], ['防波堤', -60, 95],
    ['船揚場', -110, 64], ['魚市場の裏', -62, -32],
  ];
  w.playerSpawns = SP.map(([name, x, z]) => ({ name, x, z, yaw: Math.atan2(x, z) }));
  w.pois.push(
    // coastal road + village
    { x: -100, z: -40 }, { x: -60, z: -40 }, { x: -20, z: -40 }, { x: 24, z: -40 }, { x: 64, z: -40 }, { x: 100, z: -40 },
    { x: -108, z: -97 }, { x: -74, z: -97 }, { x: -94, z: -81 }, { x: -60, z: -81 }, { x: -86, z: -56 }, { x: -58, z: -54 }, { x: -38, z: -52 },
    // warehouses / cold store
    { x: -20, z: -70 }, { x: 1, z: -52 }, { x: 15, z: -78 }, { x: 29, z: -58 }, { x: 2, z: -80 },
    // container terminal
    { x: 50, z: -100 }, { x: 78, z: -76 }, { x: 106, z: -70 }, { x: 62, z: -52 }, { x: 92, z: -52 }, { x: 78, z: -100 },
    // quay
    { x: -80, z: -8 }, { x: -50, z: 6 }, { x: -48, z: -12 }, { x: -14, z: -8 }, { x: 10, z: 2 }, { x: 40, z: -10 }, { x: 64, z: 2 }, { x: 84, z: -4 }, { x: 82, z: -24 },
    // east pier, west shore, breakwater
    { x: 96.5, z: 24 }, { x: 108, z: 56 }, { x: 104, z: 88 }, { x: -108, z: 30 }, { x: -106, z: 80 }, { x: -70, z: 95 }, { x: -10, z: 95 }, { x: 40, z: 95 }, { x: 66, z: 97 },
    // tidal flat
    { x: -60, z: 40 }, { x: -20, z: 56 }, { x: 20, z: 44 }, { x: 60, z: 60 }, { x: -76, z: 70 }, { x: 80, z: 32 },
  );
  // mercenary look-outs at the harbour office and the warehouse yard
  w.botSpawns.push({ x: 82, z: -34, kind: 'guard' }, { x: 16, z: -52, kind: 'guard' });
}

// ------------------------------------------------------------ ground: quay level, basin floor, water, backdrop
function ground(w, K, M) {
  const E = HB_HALF + 40, S = 2, n = (E * 2) / S;
  const cn = createNoise2D(733);
  const mesh = (cellOk, hf, cf, mat, uvs) => {
    const pos = [], col = [], uv = [], idx = [];
    const c = new THREE.Color();
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const x = -E + i * S, z = -E + j * S;
      pos.push(x, hf(x, z), z); uv.push(x / uvs, -z / uvs);
      cf(c, x, z); col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      if (!cellOk(-E + (i + 0.5) * S, -E + (j + 0.5) * S)) continue;
      const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const g = new THREE.Mesh(geo, mat); g.receiveShadow = true; w.objects.add(g);
  };
  // quay level: grey concrete on the aprons, darker packed earth in the village
  const cA = new THREE.Color('#77766f'), cB = new THREE.Color('#5d5c57'), cV = new THREE.Color('#6b6455'), cQ = new THREE.Color('#8b8a82');
  mesh((x, z) => isLand(x, z) && !inR(UNDER.ramp, x, z) && !inR(UNDER.flat, x, z), () => 0, (c, x, z) => {
    c.copy(cA).lerp(cB, clamp(cn(x * 0.05, z * 0.05) * 0.8 + 0.35, 0, 1));
    if (x < -50 && z < -46) c.lerp(cV, 0.7);
    if (z > -6 && z < 10.5) c.lerp(cQ, 0.6);
    if (z > 88 || x > 92) c.lerp(cQ, 0.45);
    c.multiplyScalar((0.92 + cn(x * 0.31 + 9, z * 0.31) * 0.08) * 2.3);
  }, M.ground, 6);
  // basin floor: wet mud, darker and greener towards the water
  const mA = new THREE.Color('#5a5346'), mB = new THREE.Color('#3f4238'), mC = new THREE.Color('#6a6455');
  mesh((x, z) => !isLand(x, z), (x, z) => basinH(x, z), (c, x, z) => {
    const h = basinH(x, z);
    c.copy(mA).lerp(mB, clamp((MUD0 - h) / 0.9, 0, 1)).lerp(mC, clamp(cn(x * 0.12, z * 0.12) * 0.5, 0, 0.4));
    c.multiplyScalar((0.85 + cn(x * 0.4, z * 0.4 + 5) * 0.12) * 1.7);
  }, M.mud, 8);
  // sea
  {
    const p = [], u = [], c = [], q = (x0, z0, x1, z1, a) => { const V = [[x0, z0, a[0]], [x0, z1, a[1]], [x1, z1, a[2]], [x1, z0, a[3]]]; for (const k of [0, 1, 2, 0, 2, 3]) { p.push(V[k][0], 0, V[k][1]); u.push(V[k][0] / 9, -V[k][1] / 9); c.push(1, 1, 1, V[k][2]); } };
    const al = (x, z) => 0.95 * clamp((WATER - basinH(x, z) + 0.02) / 0.42, 0, 1), one = [0.95, 0.95, 0.95, 0.95], F = 700;
    for (let x = -E; x < E; x += 2) for (let z = 8; z < 104; z += 2) {   // inside the basin: thin where it is shallow, none over dry mud
      if (isLand(x + 0.01, z + 0.01) && isLand(x + 1.99, z + 1.99) && isLand(x + 0.01, z + 1.99) && isLand(x + 1.99, z + 0.01)) continue;
      const a = [al(x, z), al(x, z + 2), al(x + 2, z + 2), al(x + 2, z)]; if (Math.max(...a) > 0) q(x, z, x + 2, z + 2, a);
    }
    for (let i = 0; i < 14; i++) for (let j = 0; j < 6; j++) q(-F + i * 100, 104 + j * 100, -F + i * 100 + 100, 204 + j * 100, one); q(E, -F, F, 104, one); q(-F, -F, -E, 104, one);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); wg.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); wg.computeVertexNormals();
    const sea = new THREE.Mesh(wg, M.water); sea.position.y = WATER; sea.renderOrder = 1; sea.receiveShadow = true; w.objects.add(sea);
  }
  const ug = new THREE.PlaneGeometry(7.4, 21); ug.rotateX(-PI / 2); ug.setAttribute('color', new THREE.Float32BufferAttribute(new Array(16).fill(1), 4)); { const U = ug.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 0.8, U.getY(i) * 2.3); }
  const pool = new THREE.Mesh(ug, M.water); pool.position.set(-20, UNDER.water, -115.5); pool.renderOrder = 1; w.objects.add(pool);
  // backdrop: wooded hills behind the railway (north) and the headland (west)
  // (one continuous ridge line per side: two rows of quads, foot → shoulder → crest)
  const hc = ['#3f4a3c', '#434d3e', '#3b463a'];
  const hN = (x) => 24 + cn(x * 0.011, 3.1) * 9 + cn(x * 0.04, 8.7) * 3.5, hW = (z) => 20 + cn(7.7, z * 0.012) * 8 + cn(1.3, z * 0.045) * 3;
  for (let i = 0; i < 26; i++) {
    const x0 = -260 + i * 20, x1 = x0 + 20, a = hN(x0), b = hN(x1);
    K.quad([x0, -1, -127], [x0, a * 0.55, -160], [x1, b * 0.55, -160], [x1, -1, -127], hc[i % 3]);
    K.quad([x0, a * 0.55, -160], [x0, a, -215], [x1, b, -215], [x1, b * 0.55, -160], hc[(i + 1) % 3]);
  }
  for (let i = 0; i < 20; i++) {
    const z0 = -215 + i * 20, z1 = z0 + 20, a = hW(z0), b = hW(z1);
    K.quad([-125.5, -1, z0], [-125.5, -1, z1], [-158, b * 0.55, z1], [-158, a * 0.55, z0], hc[(i + 2) % 3]);
    K.quad([-158, a * 0.55, z0], [-158, b * 0.55, z1], [-215, b, z1], [-215, a, z0], hc[i % 3]);
  }
}

// ============================================================ runtime: nav levels, lower-deck crew, ambience, lighthouse beam
export class HarborRuntime {
  constructor(w) {
    this.w = w; this.game = null;
    this.navMasks = [];        // closed cells (hatches, stair holes) — filled by the builders
    this.lowPois = [];
    this.lowNav = null;
    this.beam = null;          // lighthouse lamp group (rotates)
    this.t = 0; this.ambT = 6; this.lowK = 0;
  }

  /**
   * Ground nav: every cell is evaluated at its own ground level (quay, flats, ramps, ship deck)
   * and the cells along a level change (quay edge, deck edge, ramp sides) are closed.
   */
  fixNav(game) {
    const nav = game.nav, phys = game.phys;
    if (!nav?.walk) return;
    const { res, half, n } = nav, tmp = [];
    const L = this._lv && this._lv.length === n * n ? this._lv : (this._lv = new Float32Array(n * n));
    if (this._lvFor !== nav) { for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) L[j * n + i] = navLevel(-half + (i + 0.5) * res, -half + (j + 0.5) * res); this._lvFor = nav; }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, x = -half + (i + 0.5) * res, z = -half + (j + 0.5) * res, lv = L[k];
      let ok = 1;
      if (z > 100.4 && lv < -1) ok = 0;                                   // open sea
      else if (lv < WATER - 0.55) ok = 0;                                 // too deep to wade
      else if ((i > 0 && Math.abs(L[k - 1] - lv) > 0.9) || (i < n - 1 && Math.abs(L[k + 1] - lv) > 0.9) || (j > 0 && Math.abs(L[k - n] - lv) > 0.9) || (j < n - 1 && Math.abs(L[k + n] - lv) > 0.9)) ok = 0;
      else for (const b of phys.near(x, z, res * 0.5 + 0.45, tmp)) { if (b.noNav) continue; if (b.y1 > lv + 0.32 && b.y0 < lv + 1.7) { ok = 0; break; } }
      nav.walk[k] = ok;
    }
    for (const r of this.navMasks) {
      const i0 = Math.max(0, Math.floor((r.x0 + half) / res)), i1 = Math.min(n - 1, Math.floor((r.x1 + half) / res));
      const j0 = Math.max(0, Math.floor((r.z0 + half) / res)), j1 = Math.min(n - 1, Math.floor((r.z1 + half) / res));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) nav.walk[j * n + i] = 0;
    }
  }

  /** Lower-deck nav grid: the NavGrid rule evaluated at hold level, closed outside the lower deck. */
  buildLowNav(game) {
    const phys = game.phys, Y = HOLD;
    const proxy = { near: (x, z, r) => phys.near(x, z, r).map((b) => ({ y0: b.y0 - Y, y1: b.y1 - Y, noNav: b.noNav })) };
    const nav = new NavGrid(proxy, (this.w.half || HB_HALF) + 4, 1);
    for (let k = 0; k < nav.walk.length; k++) {
      if (!nav.walk[k]) continue;
      const c = nav.center(k);
      if (!inR(LOWER, c.x, c.z)) nav.walk[k] = 0;
    }
    return nav;
  }

  /** Spawn the lower-deck crew on its own nav (manager proxy with a different `nav`). */
  spawnLower(game, sp) {
    const mgr = game.bots;
    if (!mgr) return;
    if (!this.lowNav || this.lowNavFor !== game.phys) { this.lowNav = this.buildLowNav(game); this.lowNavFor = game.phys; }
    const sub = Object.create(mgr);
    sub.nav = this.lowNav;
    const pois = this.lowPois;
    sub.patrolPoints = () => pois;
    const put = (kind, p) => {
      const k = this.lowNav.nearestWalkable(p.x, p.z, 5);
      if (k < 0) return null;
      const c = this.lowNav.center(k);
      const b = new Bot(sub, kind, c.x, c.z, { x: c.x, z: c.z });
      b.pos.y = HOLD + 0.05; b.vel.set(0, 0, 0);
      b.m.root.position.copy(b.pos);
      b.lowerDeck = true;
      mgr.bots.push(b);
      return b;
    };
    const list = shuffle(pois.slice());
    const nDrift = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < nDrift && i < list.length; i++) put('drifter', list[i]);
    if (Math.random() < 0.5) put('mercenary', list[list.length - 1]);
  }

  // ---------------- raid lifecycle
  start(game) {
    this.game = game; this.t = 0; this.lowK = 0; this.ambT = 5;
    this.hemiTouched = this.sunTouched = this.envTouched = false;
    this.fixNav(game);
    this.spawnLower(game, game.spawnPoint);
    return game.extracts;      // the default pick (3 of the 4 ordinary extracts); conditional ones: src/extract-rules.js
  }

  interact() { return ''; }

  update(dt) {
    const g = this.game;
    if (!g || (g.state !== 'raid' && g.state !== 'dying')) return;
    this.t += dt; SEA_T.value = this.t;
    const cam = g.camera.position;
    // lower deck: only the open hatches let daylight in
    const under = inLowerDeck(cam.x, cam.z, cam.y) && !HATCH.some((h) => inR(h, cam.x, cam.z));
    this.lowK = damp(this.lowK, under ? 1 : 0, 3, dt);
    const hemi = g.weather?.findHemi?.(), W = g.weather?.cur;
    if (hemi && W) {
      const base = W.rain ? hemi.intensity : W.hemi;
      if (this.lowK > 0.005 || this.hemiTouched) { hemi.intensity = base * lerp(1, 0.3, this.lowK); this.hemiTouched = this.lowK > 0.005; }
    }
    const sun = this.w.sun;
    if (sun && W) { if (this.sunBase == null || !this.sunTouched) this.sunBase = sun.intensity; if (this.lowK > 0.005 || this.sunTouched) { sun.intensity = this.sunBase * lerp(1, 0.5, this.lowK); this.sunTouched = this.lowK > 0.005; } }
    if (g.scene && (this.lowK > 0.005 || this.envTouched)) { if (!this.envTouched) this.envBase = g.scene.environmentIntensity ?? 1; g.scene.environmentIntensity = this.envBase * lerp(1, 0.2, this.lowK); this.envTouched = this.lowK > 0.005; }
    // lighthouse lamp: turns slowly, brighter the darker it gets
    if (this.beam) {
      this.beam.rotation.y = this.t * 0.7;
      const dark = clamp(1.25 - (W?.hemi ?? 1.2), 0.12, 1);
      for (const m of this.beam.userData.mats) m.opacity = m.userData.o * dark;
    }
    // ambience: waves on the flats, gulls, the channel buoy, the hull settling
    this.ambT -= dt;
    if (this.ambT <= 0) {
      this.ambT = rand(3.5, 8);
      const P = g.player.pos, r = Math.random();
      let name, pos;
      if (r < 0.45) { name = 'hb_wave'; pos = new THREE.Vector3(clamp(P.x + rand(-25, 25), -90, 88), WATER, clamp(P.z + rand(-10, 30), 30, 96)); }
      else if (r < 0.7) { name = 'hb_gull'; pos = new THREE.Vector3(P.x + rand(-40, 40), 14, clamp(P.z + rand(-30, 30), 10, 110)); }
      else if (r < 0.85) { name = 'hb_bell'; pos = new THREE.Vector3(83, WATER + 1, 94); }
      else { name = 'hb_creak'; pos = new THREE.Vector3(rand(0, 60), 0, 17); }
      if (Math.hypot(pos.x - P.x, pos.z - P.z) < 110) g.audio.sfx(name, { pos, volume: g.weather?.isNight && name === 'hb_gull' ? 0 : 1 });
    }
  }
}

// ============================================================ guard posts (floors the ground nav can't reach)
{
  const N = PI, S = 0, E = PI / 2, W = -PI / 2;
  const L2 = DECK + 3.1, L3 = DECK + 6.2;
  POSTS.harbor = [
    { x: 10, y: L3, z: 14, yaw: E, to: { x: 10, z: 20 }, kind: 'guard', p: 0.6, arc: 1.0 },          // ship: wheelhouse
    { x: 1.5, y: L3, z: 17, yaw: W, kind: 'drifter', p: 0.45, arc: 1.2 },                             // ship: boat deck (aft)
    { x: 12, y: L2, z: 16.5, yaw: W, to: { x: 2, z: 16.5 }, kind: 'drifter', p: 0.6 },                // ship: cabin corridor
    { x: 66, y: 12, z: 96.6, yaw: N, kind: 'guard', p: 0.5, arc: 1.2 },                               // lighthouse gallery (north side)
    { x: 27, y: 14.4, z: 20, yaw: S, to: { x: 27, z: 12 }, kind: 'drifter', p: 0.4, arc: 1.2 },       // crane A boom walkway
    { x: -65, y: 3.4, z: -20, yaw: E, kind: 'drifter', p: 0.55, arc: 0.9 },                           // fish market office (2F)
    { x: -3, y: 3.4, z: -94, yaw: S, to: { x: 6, z: -94 }, kind: 'drifter', p: 0.55 },                // warehouse mezzanine
    { x: -38, y: 3.4, z: -70, yaw: S, kind: 'drifter', p: 0.5 },                                      // fishermen's co-op 2F
    { x: 60, y: 5.2, z: -78, yaw: S, kind: 'guard', p: 0.45, arc: 1.2 },                              // container stack top
  ];
}

// ============================================================ tactical map data (src/map.js)
export const MAP_VIEW = {
  title: 'HAIURA HARBOR — TACTICAL MAP',
  grid: { start: -120, step: 40, count: 6 },
  areas: [
    ['漁村', -86, -88], ['漁協', -38, -70], ['第一倉庫', 1, -84], ['冷凍倉庫', 29, -88], ['コンテナターミナル', 80, -84], ['臨港ゲート', 106, -48],
    ['魚市場', -48, -14], ['船揚場', -108, 34], ['貨物船 第八灰浦丸', 30, 26], ['港湾事務所', 82, -22], ['東突堤・燃料基地', 107, 44],
    ['干潟', -30, 52], ['防波堤', -30, 96], ['灯台', 66, 82], ['アンダーパス', -20, -110], ['ガントリークレーン', 27, -6],
  ],
  roads: [[-120, -44, 120, -36], [-24, -100, -16, -44], [-120, -6, 92, 8], [92, -36, 100, 10]],
  /** Water, ramps between the levels and the ship outline. mv = MapView. */
  drawExtra(c, mv) {
    const rx = (x) => mv.wx(x), rz = (z) => mv.wz(z);
    c.save();
    // shallow water (where the basin floor is below the tide line) + open sea
    c.fillStyle = 'rgba(70,110,135,0.30)';
    for (let z = 10; z < 128; z += 2) for (let x = -128; x < 128; x += 2) {
      if (isLand(x + 1, z + 1) || inShip(x + 1, z + 1)) continue;
      if (basinH(x + 1, z + 1) < WATER) c.fillRect(rx(x), rz(z), rx(x + 2) - rx(x) + 0.5, rz(z + 2) - rz(z) + 0.5);
    }
    // ramps / steps between quay and flats
    c.fillStyle = 'rgba(200,160,32,0.4)';
    for (const q of RAMPS) c.fillRect(rx(q.r.x0), rz(q.r.z0), rx(q.r.x1) - rx(q.r.x0), rz(q.r.z1) - rz(q.r.z0));
    // lower deck of the ship (dashed) and the hull breach
    c.strokeStyle = 'rgba(120,170,200,0.85)'; c.lineWidth = 1.3; c.setLineDash([4, 3]);
    c.strokeRect(rx(LOWER.x0), rz(LOWER.z0), rx(LOWER.x1) - rx(LOWER.x0), rz(LOWER.z1) - rz(LOWER.z0)); c.setLineDash([]);
    c.font = '600 11px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
    const marks = [[-88, 20, 'スロープ'], [-18, 13, '石段'], [77, 14, '崩れた岸壁'], [-37, 86, '斜路'], [90, 52, '石段'], [47, 25, '船腹の破孔'], [-74, 12, '排水トンネル']];
    for (const [x, z, t] of marks) {
      const px = rx(x), pz = rz(z);
      c.fillStyle = 'rgba(0,0,0,0.7)'; c.beginPath(); c.arc(px, pz, 5, 0, PI * 2); c.fill();
      c.strokeStyle = '#d8b040'; c.lineWidth = 1.4; c.beginPath(); c.arc(px, pz, 5, 0, PI * 2); c.stroke();
      mv.label(c, t, px + 8, pz + 4, '#e0c070');
    }
    mv.label(c, '干潟：岸壁の下（引き潮）', rx(-66), rz(30), '#8fb8d0');
    c.restore();
  },
};
