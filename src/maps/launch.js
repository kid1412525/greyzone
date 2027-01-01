// ============================================================
// GREYZONE — 天ノ岬射場 / CAPE AMANO LAUNCH SITE (seventh map).
// A rocket range on a headland, given up with the count stopped at nine seconds. 250 m square.
//  • Launch mound (y +5): the mobile launcher with 「鵲」 No. 4 still on it, umbilical tower, flame trench below (y −3), pump and
//    control rooms inside the mound on both sides of the trench. The crawlerway climbs to it from the west.
//  • Assembly building (x −104 … −60): high bay with work platforms round a second core stage, shops and offices, clean-room annex.
//  • Launch control with the firing room (south-west), propellant farm (east), powder magazines (north), antenna hill (north-west),
//    fire station and power house, press stand with the count-down clock (south), unloading quay (south-east), sea in the east.
// Files: launch-ground.js heights and ground · launch-kit.js pieces · launch-pad.js mound, launcher, rocket, tanks ·
//        launch-base.js buildings, roads, fences · this one: runtime, keys, loot tables, map data.
// Bots walk one layer (fixNav): out of doors the ground, inside the mound the room floors. Decks and upper floors are guard posts.
// ============================================================
import * as THREE from 'three';
import { clamp, damp, rand } from '../utils.js';
import { POSTS } from '../guard-posts.js';
import { registerSfx } from '../audio.js';
import { ITEMS, LOOT_TABLES } from '../items.js';
import { HarborKit } from './harbor-kit.js';
import { launchTools } from './launch-kit.js';
import { ground, launchHeight, topH, seaTime, shoreX, LN_HALF, PAD, PAD_Y, TRENCH, TRENCH_RAMP, TRENCH_Y, SEA_Y, RAMP_W, ROOM_A, ROOM_B, ROOM_C, CUTS, inR } from './launch-ground.js';
import { buildPad } from './launch-pad.js';
import { groundShade, shadeUpdate, handLamps, skyIn } from './launch-shade.js';
import { buildBase } from './launch-base.js';
import { floors, footprints, contact, stains } from './launch-detail.js';
import { armour, groves, verges } from './launch-coast.js';

export { launchHeight };

// ------------------------------------------------------------ keycards (three tiers, low → high)
export const LN_KEYS = {
  kc_ln_clean: {
    name: '衛星整備室カード〈青〉', short: '青カード', type: 'key', card: true, map: 'launch', tier: 1, w: 1, h: 1, uses: 200, price: 170000, buyMul: 2.2,
    opens: 'ln_clean', opensName: '衛星整備棟 クリーンルーム', area: '天ノ岬射場', color: '#3a78c0',
    desc: '天ノ岬射場・衛星整備棟のクリーンルームを開く認証カード〈下位〉。載せられなかった衛星の部品と医療品が残る。',
  },
  kc_ln_dir: {
    name: '射場長室カード〈黄〉', short: '黄カード', type: 'key', card: true, map: 'launch', tier: 2, w: 1, h: 1, uses: 160, price: 520000, buyMul: 2.2,
    opens: 'ln_director', opensName: '発射管制棟 射場長室', area: '天ノ岬射場', color: '#d8b830',
    desc: '天ノ岬射場・発射管制棟2階の射場長室を開く認証カード〈中位〉。金庫と、打ち上げ中止の夜の記録が置かれたまま。',
  },
  kc_ln_bunker: {
    name: '射点地下予備指令室カード〈赤〉', short: '赤カード', type: 'key', card: true, map: 'launch', tier: 3, w: 1, h: 1, uses: 100, price: 1550000, buyMul: 2.2,
    opens: 'ln_bunker', opensName: '射点地下 予備指令室', area: '天ノ岬射場', color: '#c03030',
    desc: '発射台の真下、盛り土の中にある予備指令室の最上位カード〈上位〉。射場警備隊が最後まで守った武器と金庫が眠る。',
  },
};
const DROPS = {
  jacket: [['kc_ln_clean', 0.12]], filing: [['kc_ln_clean', 0.3], ['kc_ln_dir', 0.06]], toolbox: [['kc_ln_clean', 0.06]],
  computer: [['kc_ln_dir', 0.07], ['kc_ln_bunker', 0.02]], safe: [['kc_ln_dir', 0.2], ['kc_ln_bunker', 0.05]],
};
for (const [id, d] of Object.entries(LN_KEYS)) if (!ITEMS[id]) ITEMS[id] = d;
for (const [table, list] of Object.entries(DROPS)) { const t = LOOT_TABLES[table]; if (t) for (const e of list) if (!t.items.some((x) => x[0] === e[0])) t.items.push(e); }

// ------------------------------------------------------------ ambience
registerSfx('ln_swell', { prio: 1, reverb: 0.25, gain: 0.6, vary: 0.1, ref: 18, fn(v, t, p) { v.nb(t, { type: 'lowpass', f: 420 * p, q: 0.5, a: 1.4, d: 2.6, g: 0.32 }); v.nb(t + 1.2, { f: 1700 * p, q: 0.6, a: 0.7, d: 1.8, g: 0.07 }); } });
registerSfx('ln_vent', { prio: 1, reverb: 0.3, gain: 0.35, vary: 0.08, ref: 12, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 2600 * p, f2: 1900, sweep: 2, q: 0.8, a: 0.5, hold: 0.8, d: 1.6, g: 0.10 }); } });      // a relief valve breathes out
registerSfx('ln_deluge', { prio: 5, reverb: 0.4, gain: 0.9, vary: 0, ref: 26, fn(v, t) { v.nb(t, { type: 'lowpass', f: 900, q: 0.4, a: 0.8, hold: 2.6, d: 1.4, g: 0.5 }); v.nb(t, { type: 'highpass', f: 2400, a: 1.0, hold: 2.4, d: 1.4, g: 0.10 }); } });
registerSfx('ln_valve', { prio: 4, reverb: 0.3, gain: 0.7, vary: 0.03, ref: 8, fn(v, t) { v.tone(t, { type: 'triangle', f: 240, f2: 150, a: 0.01, d: 0.25, g: 0.25 }); v.nb(t + 0.1, { type: 'bandpass', f: 700, q: 2, a: 0.1, hold: 0.5, d: 0.5, g: 0.2 }); } });

const SPAWNS = [['正門前', -116, 44], ['アンテナ丘のふもと', -118, -84], ['火薬庫の裏', -66, -118], ['北の道路', 40, -118], ['水素タンクの北', 104, -112], ['酸素タンクの浜', 106, 24], ['揚陸岸壁', 104, 98], ['報道席の南', 20, 116], ['見学道路', -46, 116], ['管制棟の裏', -116, 100]];
export function buildLaunch(w) {
  const K = new HarborKit(w), rt = new LaunchRuntime(w), T = launchTools(w, K);
  w.half = LN_HALF; w.rt = rt; w.mapView = MAP_VIEW;
  // sea air: a paler, warmer sky than the harbour; the sun stands over the sea so that tower and rocket are lit from the south-east and cast their shadow down the crawlerway
  w.skyFill = 0.30; w.sunReach = 175;      // a low hard sun: warm where it falls, blue in the shade, shadows as long as the tower asks for
  w.skyOver = { 'night/clear': { hemi: 1.55, sunI: 0.95, hemiSky: '#7f98c4', hemiGround: '#4a4a48' }, 'day/clear': { sun: '#ffe3c0', sunI: 3.55, hemiSky: '#8fb2e4', hemiGround: '#6a5946', hemi: 0.86, env: 0.30, exposure: 0.98, vm: 1.0 }, night: { top: '#050a14', horizon: '#2c3a4e', fog: '#161d28', bg: '#161d28', clearHorizon: '#30435e', clearFog: '#1a2430', hemi: 0.62 } };
  w.sunOver = { day: { sunDir: [0.66, 0.38, 0.50], skySun: [0.66, 0.26, 0.50] }, dusk: { sunDir: [-0.80, 0.16, 0.42], skySun: [-0.80, 0.07, 0.42] } };
  w.roomLight = { amb: 0.52, min: 0.85, soft: 0.85, panel: [0.55, 0.42], spill: 0.30, back: 0.050, hand: 0.85, body: 0.62, bounce: 1.7 };      // rooms: islands of light under the fittings that burn, dusk between them
  const heard = w.props.on ? footprints(w) : null; floors(w);
  ground(w, K);
  buildPad(w, K, T, rt);
  buildBase(w, K, T, rt);
  armour(w); groves(w, [...SPAWNS.map(([, x, z]) => [x, z, 7]), [-121, 34, 9], [82, -121, 9], [-30, 121, 9], [-101, 124, 9], [-124, -72, 8]]); heard?.(); verges(w, T);
  w.late(() => { contact(w, T); stains(w, T); T.finish(); skyIn(w); }); K.finish(); groundShade(w); handLamps(w);

  // standing water: the trench never dries, the rooms in the mound leak, asphalt and concrete keep puddles after rain
  const wet = { y: TRENCH_Y + 0.006, in: 1, edge: [0.3, 1.5, 0.3, 0.6] };
  w.damp = { haze: 1.1, near: 26, areas: [
    [-83.4, 57.0, -74.6, 69.2, 0.34, { y: 0.047, in: 1, edge: 1.2, shine: 0.8, dark: 0.7 }], [-95.4, 70.6, -74.6, 83.4, 0.24, { y: 0.047, in: 1, edge: 1.5, shine: 0.7, dark: 0.6 }], [-73.4, 56.6, -52.6, 83.4, 0.22, { y: 0.047, in: 1, edge: 1.5, shine: 0.7, dark: 0.6 }],
    [48.05, -80, 59.95, -34.4, 0.66, wet], [28.3, -51.7, 45.7, -34.3, 0.50, { y: 0.012, in: 1, edge: 0.4 }], [62.3, -51.7, 79.7, -34.3, 0.62, { y: 0.012, in: 1, edge: 0.3 }], [28.3, -31.7, 45.7, -20.3, 0.36, { y: 0.012, in: 1, edge: 0.6 }],
    [12, -45.8, 27.9, -42.2, 0.62, { y: 0.012, in: 1, edge: 0.4 }], [80.1, -45.8, 96, -42.2, 0.62, { y: 0.012, in: 1, edge: 0.4 }],
    [-83.6, -45.4, -60.6, 1.4, 0.30, { y: 0.046, in: 1, edge: 3.5, shine: 0.6, dark: 0.7 }],
    [25, -53, 47.4, 9, 0.46, { y: PAD_Y + 0.006 }], [60.6, -53, 83, 9, 0.46, { y: PAD_Y + 0.006 }], [47.4, -9, 60.6, 9, 0.44, { y: PAD_Y + 0.006 }],
    [-118, 30.4, 106, 37.6, 0.50], [-45.6, -84, -38.4, 30, 0.48], [-45.6, 38, -38.4, 120, 0.48], [12, -103.6, 100, -98.4, 0.48], [100.4, -98, 105.6, 30, 0.46], [97, 67, 117, 101, 0.50, { yard: 1 }], [-66, -97, 11, -89, 0.46, { yard: 1 }], [-59.5, -45, -46.5, 1, 0.46, { yard: 1 }]],
  rooms: [[28, 0, -52, 46, 4.4, -34, 38, 1.8, -42], [62, 0, -52, 80, 4.4, -34, 71, 1.8, -42], [28, 0, -32, 46, 4.4, -20], [-84, 0, -46, -60, 24, 2, -74, 2.6, -16]] };

  w.extracts = [
    { name: '西の正門', x: -121, z: 34, r: 3.5 },
    { name: '北の保安林道', x: 82, z: -121, r: 3.5 },
    { name: '東の揚陸岸壁', x: 112, z: 92, r: 3.5 },
    { name: '南の見学道路', x: -30, z: 121, r: 3.5 },
  ];
  w.playerSpawns = SPAWNS
    .map(([name, x, z]) => ({ name, x, z, yaw: Math.atan2(x, z) }));
  w.pois.push(...[[-100, 34], [-52, 34], [-20, 34], [30, 34], [72, 34], [102, 34], [-46, -62], [-46, 12], [-42, 70], [-42, 104], [-28, -22], [2, -22], [20, -22], [36, -4], [72, -8], [72, -40], [36, -48], [54, 4], [54, -66], [54, -88], [37, -43], [71, -43], [104, -44], [-70, -22], [-70, -40], [-70, -4], [-88, -38], [-94, -10], [-82, 14], [-72, 78], [-80, 64.6], [-60, 62], [-28, -92], [-50, -104], [-6, -104], [-100, -100], [24, -100], [88, -100], [104, -66], [104, 8], [102, 52], [106, 84], [16, 50], [-28, 52], [24, 83], [60, 70], [70, 100]].map(([x, z]) => ({ x, z })));
  w.botSpawns.push({ x: -52, z: 40, kind: 'guard' }, { x: 30, z: -36, kind: 'guard' });
}

// ============================================================ runtime: levels for the bots, the deluge, the count-down clock, ambience
export class LaunchRuntime {
  constructor(w) { this.w = w; this.t = 0; this.ambT = 4; this.navMasks = []; this.flow = 0; this.wet = 0; this.jets = []; this.lowK = 0; }

  /** Every cell at its own ground level; cells along a sheer edge and in deep water are closed. */
  fixNav(game) {
    const nav = game.nav, phys = game.phys; if (!nav?.walk) return; const { res, half, n } = nav, tmp = [];
    if (this._for !== nav) { const L = this._lv = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) L[j * n + i] = launchHeight(-half + (i + 0.5) * res, -half + (j + 0.5) * res); this._for = nav; } const L = this._lv;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, x = -half + (i + 0.5) * res, z = -half + (j + 0.5) * res, lv = L[k]; let ok = 1;
      if (x > shoreX(z) - 0.5) ok = 0;
      else if ((i > 0 && Math.abs(L[k - 1] - lv) > 0.9) || (i < n - 1 && Math.abs(L[k + 1] - lv) > 0.9) || (j > 0 && Math.abs(L[k - n] - lv) > 0.9) || (j < n - 1 && Math.abs(L[k + n] - lv) > 0.9)) ok = 0;
      else for (const b of phys.near(x, z, res * 0.5 + 0.45, tmp)) { if (b.noNav) continue; if (b.y1 > lv + 0.34 && b.y0 < lv + 1.7) { ok = 0; break; } }
      nav.walk[k] = ok;
    }
    for (const r of this.navMasks) for (let z = r[1] + 0.5; z < r[3]; z++) for (let x = r[0] + 0.5; x < r[2]; x++) { const k = nav.idx(x, z); if (k >= 0) nav.walk[k] = 0; }
  }

  start(game) { this.game = game; this.t = 0; this.ambT = 4; this.flow = 0; this.delugeT = 0; this.used = false; this.fixNav(game); return game.extracts; }

  /** Deluge valve in the pump room: water over the launcher and through the trench for forty seconds, once per raid. */
  interact(game, press) {
    const V = this.valve, P = game.player; if (!V || this.used) return ''; const d = Math.hypot(P.pos.x - V.x, P.pos.z - V.z); if (d > 1.9 || Math.abs(P.pos.y - V.y) > 1.5) return '';
    if (press) { this.used = true; this.delugeT = 40; game.audio.sfx('ln_valve', { pos: new THREE.Vector3(V.x, V.y + 1.2, V.z) }); game.hud.toast?.('注水開始 — 40秒間、発射台と火炎溝が水煙に包まれる', 'warn'); game.bots?.hear?.({ x: 54, y: 6, z: -22 }, 90); }
    return '[F] 消音注水の弁を開く（発射台が水煙に包まれる）';
  }

  update(dt) {
    this.t += dt; seaTime(this.t); const g = this.game; if (g) shadeUpdate(g); if (!g || (g.state !== 'raid' && g.state !== 'dying')) return;
    const P = g.player.pos;
    if (this.delugeT > 0) {
      this.delugeT -= dt; this.flow = damp(this.flow, this.delugeT > 2 ? 1 : 0, 2, dt); if ((this.sndT = (this.sndT || 0) - dt) <= 0) { this.sndT = 2.2; g.audio.sfx('ln_deluge', { pos: new THREE.Vector3(54, 4, -24) }); }
      const E = g.effects?.norm, d = Math.hypot(P.x - 54, P.z + 24);
      if (E?.spawn && d < 95) for (let i = 0; i < (d < 45 ? 5 : 2); i++) { const j = this.jets[Math.floor(Math.random() * this.jets.length)]; if (j) E.spawn(j[0] + rand(-0.5, 0.5), j[1], j[2] + rand(-0.5, 0.5), j[3] * rand(2, 5), rand(0.5, 2.5), j[4] * rand(2, 5), 0.74, 0.77, 0.79, 0.34, rand(1.2, 2.4), 0.4, rand(2.0, 3.6), 2.5, 0.9);
        const z = rand(-70, -14); E.spawn(rand(49, 59), TRENCH_Y + rand(0.2, 2.5), z, 0, rand(0.3, 1.1), -rand(2, 5), 0.70, 0.73, 0.75, 0.42, rand(1.6, 3), 0.8, rand(2.4, 4), 0.2, 0.7); }
    }
    this.ambT -= dt;
    if (this.ambT <= 0) { this.ambT = rand(4, 9); const r = Math.random(); if (r < 0.7) { const z = clamp(P.z + rand(-40, 40), -120, 120); if (P.x > 10) g.audio.sfx('ln_swell', { pos: new THREE.Vector3(shoreX(z) + 4, SEA_Y, z) }); } else { const q = Math.random() < 0.5 ? [54, 14, -22] : [104, 6, -80]; if (Math.hypot(q[0] - P.x, q[2] - P.z) < 60) g.audio.sfx('ln_vent', { pos: new THREE.Vector3(...q) }); } }
  }
}

// ============================================================ guard posts (floors the ground nav can't reach)
{
  const N = Math.PI, S = 0, E = Math.PI / 2, W = -Math.PI / 2;
  POSTS.launch = [
    { x: 44, y: 11, z: -34, yaw: W, to: { x: 44, z: -12 }, kind: 'guard', p: 0.6, arc: 1.2 },          // launcher deck, west side
    { x: 64, y: 11, z: -12, yaw: E, to: { x: 64, z: -34 }, kind: 'drifter', p: 0.5, arc: 1.2 },        // launcher deck, east side
    { x: 53.6, y: 15, z: -12.8, yaw: N, kind: 'guard', p: 0.45, arc: 1.4 },                              // umbilical tower, second level
    { x: -88, y: 5.25, z: -30, yaw: E, to: { x: -88, z: -12 }, kind: 'drifter', p: 0.55 },               // assembly building: gallery over the high bay
    { x: -68.6, y: 4.65, z: 60, yaw: W, to: { x: -68.6, z: 80 }, kind: 'guard', p: 0.6 },                    // firing room
    { x: 20, y: 3.6, z: 96, yaw: N, kind: 'drifter', p: 0.4, arc: 1.3 },                                // press stand, top row
  ];
}

// ============================================================ tactical map data (src/map.js)
export const MAP_VIEW = {
  title: 'CAPE AMANO LAUNCH SITE — TACTICAL MAP',
  grid: { start: -125, step: 50, count: 5 },
  areas: [['組立棟', -82, -22], ['衛星整備棟', -90, 12], ['発射管制棟', -74, 72], ['射点', 73, 0], ['火炎溝', 54, -62], ['液体水素タンク', 100, -98], ['液体酸素タンク', 98, 50], ['火薬庫', -28, -108], ['アンテナ丘', -101, -102], ['消防車庫', -28, 46], ['発電棟', 16, 58], ['報道席', 24, 98], ['揚陸岸壁', 106, 76], ['クローラー道路', -28, -22], ['給水塔', 6, -72]],
  roads: [[-125, 30, 108, 38], [-46, -84, -38, 125], [10, -104, 106, -98], [100, -98, 106, 66], [-60, -32, -16, -12]],
  drawExtra(c, mv) {
    const X = (x) => mv.wx(x), Z = (z) => mv.wz(z), box = (r) => [X(r.x0), Z(r.z0), X(r.x1) - X(r.x0), Z(r.z1) - Z(r.z0)]; c.save();
    c.fillStyle = 'rgba(70,110,135,0.34)'; for (let z = -132; z < 132; z += 4) { const s = shoreX(z + 2); c.fillRect(X(s), Z(z), X(140) - X(s), Z(z + 4) - Z(z) + 0.5); }
    c.strokeStyle = 'rgba(200,190,160,0.6)'; c.lineWidth = 1.2; c.strokeRect(...box(PAD)); c.strokeStyle = 'rgba(200,190,160,0.28)'; c.strokeRect(...box({ x0: PAD.x0 - 12, z0: PAD.z0 - 12, x1: PAD.x1 + 12, z1: PAD.z1 + 12 }));
    c.fillStyle = 'rgba(10,10,12,0.55)'; c.fillRect(...box(TRENCH)); c.fillRect(...box(TRENCH_RAMP)); c.fillStyle = 'rgba(200,160,32,0.35)'; c.fillRect(...box(RAMP_W)); c.fillRect(...box(TRENCH_RAMP));
    c.strokeStyle = 'rgba(120,170,200,0.85)'; c.setLineDash([4, 3]); for (const r of [ROOM_A, ROOM_B, ROOM_C]) c.strokeRect(...box(r)); c.setLineDash([]);
    c.font = '600 11px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
    for (const [x, z, t] of [[4, -22, '搬入斜路'], [54, -90, '火炎溝の口'], [18, -44, '西口'], [90, -44, '']]) { const px = X(x), pz = Z(z); c.fillStyle = 'rgba(0,0,0,0.7)'; c.beginPath(); c.arc(px, pz, 5, 0, 6.3); c.fill(); c.strokeStyle = '#d8b040'; c.lineWidth = 1.4; c.beginPath(); c.arc(px, pz, 5, 0, 6.3); c.stroke(); if (t === '西口') { c.textAlign = 'right'; mv.label(c, t, px - 8, pz + 4, '#e0c070'); c.textAlign = 'left'; } else if (t) mv.label(c, t, px + 8, pz + 4, '#e0c070'); }
    c.restore();
  },
};
