// ============================================================
// GREYZONE — 霧ヶ崎旧市街 / KIRIGASAKI OLD TOWN (third map).
// A tight, vertical old-town district built over an abandoned subway station.
//  • Street level (y 0): station plaza, a main avenue over the tracks, narrow streets and alleys,
//    multi-storey buildings (mixed-use block, hotel 4F + roof, apartments, open parking decks…).
//  • Underground (y −5 / track bed −5.5): ticket hall, staff rooms, two side platforms with an
//    abandoned train, west tunnel (street collapse crater + cave-in), east tunnel with the
//    substation room and a ventilation shaft.
//  • Connections: two station stairways, a service stair inside the maintenance office, the
//    crater ramp in the west and a rubble mound under a collapsed piece of the avenue.
// Bots: the regular NavGrid is one ground layer (street). The underground gets its own NavGrid
// (built here from the same physics, shifted down to platform level) and its bots path on it
// through a manager proxy (Object.create(game.bots) with a different `nav`), so they never try to
// walk the street layout below ground. Upper floors / roofs use guard posts (src/guard-posts.js).
// Built with the same World helper API as the other maps (B / C / wall / stairs / lootAt ...).
// ============================================================
import * as THREE from 'three';
import { createNoise2D, mulberry32 } from '../noise.js';
import { canvasTexture, clamp, damp, lerp, rand, shuffle } from '../utils.js';
import { registerSurface } from '../surfaces.js';   // PBR texture sets (medium/high quality)
import { ITEMS, LOOT_TABLES } from '../items.js';
import { addLockedRoom } from '../doors.js';
import { NavGrid } from '../physics.js';
import { Bot } from '../bots.js';
import { POSTS } from '../guard-posts.js';

export const M_HALF = 90;
const UG = -5.0;        // platform / concourse floor
const TR = -5.5;        // track bed
const CEIL = -0.5;      // underside of the street slab
const FH = 3.4;         // storey height of the street buildings
const SW = 1.4;         // stair lane width
const PI = Math.PI;

const R = (x0, z0, x1, z1) => ({ x0, z0, x1, z1 });
const inR = (r, x, z) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;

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
};
const TRACK = [R(-40, -4, 40, 4), UGR.TW, UGR.TE, UGR.AL];
export const RAMP = R(-66, -24, -56, -4);          // crater ramp (street z −24 → track bed z −4)
const CRATER = R(-66, -24, -56, 4);                // open to the sky
const COLLAPSE = R(28, -8, 36, -2);                // collapsed piece of the avenue (rubble mound)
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
const MET_KEYS = {
  key_met_pawn: {
    name: '質屋「丸八」金庫室の鍵', short: '質屋', type: 'key', w: 1, h: 1, uses: 15, price: 58000, buyMul: 2.4,
    opens: 'met_pawn', opensName: '質屋 金庫室', area: '霧ヶ崎旧市街', color: '#b0884a',
    desc: '霧ヶ崎旧市街・駅北の長屋にある質屋の金庫室の鍵。質流れの貴金属と金庫が残っているという。',
  },
  kc_met_sig: {
    name: '信号制御室カード〈緑〉', short: '緑カード', type: 'key', card: true, w: 1, h: 1, uses: 8, price: 168000, buyMul: 2.2,
    opens: 'met_signal', opensName: '地下駅 信号制御室', area: '霧ヶ崎旧市街', color: '#3a9a5a',
    desc: '霧ヶ崎駅の地下職員区画にある信号制御室の認証カード。制御盤の部品と職員の私物が手付かずのまま眠る。',
  },
};
const MET_KEY_DROPS = {
  jacket: [['key_met_pawn', 0.3]],
  filing: [['key_met_pawn', 0.45], ['kc_met_sig', 0.12]],
  safe: [['kc_met_sig', 0.45]],
  computer: [['kc_met_sig', 0.15]],
  toolbox: [['kc_met_sig', 0.06]],
};
for (const [id, d] of Object.entries(MET_KEYS)) if (!ITEMS[id]) ITEMS[id] = d;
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
      rubble: new THREE.MeshStandardMaterial({ color: '#77746c', roughness: 1, flatShading: true }),
      rail: new THREE.MeshStandardMaterial({ color: '#8a8580', roughness: 0.35, metalness: 0.85 }),
    };
    registerSurface(MATS.tile, 'tile_station', { tint: 1.1 });
    registerSurface(MATS.wtile, 'wall_tile', { tint: 0.65 });   // glazed tiles, tinted by vertex colours
    registerSurface(MATS.ground, 'asphalt', { uvm: 6, tint: 0.75 });   // shares the asphalt map (ground UVs x / 6)
  }
  Object.assign(w.M, { mtile: MATS.tile, mwtile: MATS.wtile, mlampOn: MATS.lampOn, mlampFlk: MATS.lampFlk, mlampOff: MATS.lampOff, mlampRed: MATS.lampRed });
  return MATS;
}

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

// ------------------------------------------------------------ kit
const D = (at, wd = 1.3, h = 2.25) => ({ at, w: wd, y0: 0, y1: h });
const WIN = (at, wd = 1.5, y0 = 1.0, y1 = 2.3) => ({ at, w: wd, y0, y1 });
function makeKit(w, rt) {
  const K = {
    /** Ceiling lamp. kind: 'on' (lit + point-light candidate), 'flk' (flickering), 'off', 'red'. */
    lamp(x, y, z, alongZ = false, kind = 'off') {
      const mat = { on: 'mlampOn', flk: 'mlampFlk', off: 'mlampOff', red: 'mlampRed' }[kind];
      if (alongZ) w.B(x - 0.12, y - 0.07, z - 0.7, x + 0.12, y, z + 0.7, mat, { collide: false });
      else w.B(x - 0.7, y - 0.07, z - 0.12, x + 0.7, y, z + 0.12, mat, { collide: false });
      if (kind === 'on' || kind === 'flk') rt.lamps.push({ x, y: y - 0.3, z, flk: kind === 'flk' });
    },
    desk(x, y, z, rot = false) { if (rot) w.C(x, y, z, 0.8, 0.75, 1.6, 'wood'); else w.C(x, y, z, 1.6, 0.75, 0.8, 'wood'); },
    counter(x0, z0, x1, z1, y = 0, color = '#6a5a48') { w.B(x0, y, z0, x1, y + 1.0, z1, 'paint', { color }); w.B(x0 - 0.03, y + 1.0, z0 - 0.03, x1 + 0.03, y + 1.05, z1 + 0.03, 'paint', { color: '#2c2a28', collide: false }); },
    shelf(x0, z, len, y = 0, h = 2.0, depth = 0.6, color = '#5a5e58') {
      w.B(x0, y, z - depth / 2, x0 + len, y + h, z - depth / 2 + 0.05, 'paint', { color });
      for (const sy of [0.1, 0.75, 1.4, h - 0.05]) w.B(x0, y + sy, z - depth / 2, x0 + len, y + sy + 0.04, z + depth / 2, 'paint', { color, collide: false });
      w.B(x0, y, z - depth / 2, x0 + len, y + h, z + depth / 2, 'wood', { visible: false });
      const Rn = w.rnd;
      for (let i = 0.2; i < len - 0.4; i += 0.6) for (const sy of [0.14, 0.79, 1.44]) if (Rn() < 0.5) w.C(x0 + i + 0.25, y + sy, z, 0.35 + Rn() * 0.15, 0.2 + Rn() * 0.35, depth * 0.7, 'paint', { collide: false, color: ['#8a6a3a', '#6a7a8a', '#9a4a3a', '#c8c0a8'][Math.floor(Rn() * 4)] });
    },
    car(x, y, z, along = 'z', kind = 'car', color = null) {
      const Rn = w.rnd;
      const col = color || ['#5a6a5a', '#6a5a4a', '#3a4a5a', '#7a7a72', '#5a2a2a', '#9a9a92', '#2f3a2f', '#8a7a3a'][Math.floor(Rn() * 8)];
      const P = (lx0, y0, lz0, lx1, y1, lz1, mat, o) => (along === 'z' ? w.B(x + lx0, y + y0, z + lz0, x + lx1, y + y1, z + lz1, mat, o) : w.B(x + lz0, y + y0, z + lx0, x + lz1, y + y1, z + lx1, mat, o));
      if (kind === 'bus') {
        P(-1.25, 0.4, -5.5, 1.25, 3.0, 5.5, 'paint', { color: color || '#c8b88a' });
        P(-1.27, 1.6, -5.2, 1.27, 2.5, 5.2, 'paint', { color: '#23282a', collide: false });
        P(-1.27, 0.9, -5.5, 1.27, 1.1, 5.5, 'paint', { color: '#4a6a5a', collide: false });
      } else if (kind === 'van') {
        P(-1.0, 0.35, -2.6, 1.0, 2.3, 2.6, 'paint', { color: color || '#c8c8c0' });
        P(-0.95, 1.5, 2.6, 0.95, 2.1, 2.62, 'paint', { color: '#2a2e30', collide: false });
      } else {
        P(-0.9, 0.3, -2.2, 0.9, 1.0, 2.2, 'paint', { color: col });
        P(-0.85, 1.0, -1.0, 0.85, 1.5, 1.1, 'paint', { color: '#2a2e30' });
      }
      const wz = kind === 'bus' ? [-3.8, 3.8] : [-1.5, 1.5];
      for (const ww of wz) for (const wx of kind === 'bus' ? [-1.2, 1.2] : [-0.95, 0.95]) P(wx - 0.12, 0, ww - 0.36, wx + 0.12, 0.72, ww + 0.36, 'paint', { color: '#1a1a1a', collide: false });
    },
    barrier(x, z, along) { if (along) w.C(x, 0, z, 2.2, 0.85, 0.6, 'concrete'); else w.C(x, 0, z, 0.6, 0.85, 2.2, 'concrete'); },
    rail(x0, z0, x1, z1, y, h = 1.0) { w.B(x0, y, z0, x1, y + h, z1, 'paint', { color: '#5a5d58' }); },
  };
  return K;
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
    inst.setColorAt(i, new THREE.Color().setHSL(0.1, 0.05 + Rn() * 0.05, 0.32 + Rn() * 0.14));
  });
  inst.castShadow = inst.receiveShadow = true;
  w.objects.add(inst);
}

// ============================================================ build
/** Build the whole map into World `w` (called from the World constructor). */
export function buildMetro(w) {
  const M = mats(w);
  const rt = new MetroRuntime(w, M);
  const K = makeKit(w, rt);
  w.half = M_HALF;
  w.rt = rt;
  w.mapView = MAP_VIEW;
  rt.ensurePool();
  rt.navMasks = [UGR.SA, UGR.SB, UGR.SC, CRATER, COLLAPSE].map((r) => ({ x0: r.x0 - 0.6, z0: r.z0 - 0.6, x1: r.x1 + 0.6, z1: r.z1 + 0.6 }));

  ground(w, M);
  streets(w, K);
  underground(w, K, M, rt);
  plaza(w, K);
  buildings(w, K);
  perimeter(w);
  scatter(w, K);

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
    { x: 0, z: 53 }, { x: -40, z: 53 }, { x: 40, z: 53 }, { x: 38, z: -36 }, { x: -12, z: -55 }, { x: 12, z: -55 }, { x: -38, z: -50 },
    { x: 74, z: -26 }, { x: 74, z: -52 }, { x: 72, z: 30 }, { x: -28, z: 32 }, { x: -74, z: 30 }, { x: -76, z: -54 }, { x: -78, z: -18 },
    { x: 41, z: 28 }, { x: -4, z: 30 }, { x: -36, z: -36 },
  );
  // hotel lobby guards
  w.botSpawns.push({ x: 36, z: -32, kind: 'guard' });
  // underground patrol points (own nav grid, see MetroRuntime.start)
  rt.ugPois = [
    { x: -14, z: -20 }, { x: 14, z: -20 }, { x: 0, z: -14 }, { x: -30, z: -7 }, { x: -10, z: -7 }, { x: 10, z: -7 }, { x: 30, z: -7 },
    { x: -22, z: 7 }, { x: 0, z: 7 }, { x: 24, z: 7 }, { x: -52, z: 0 }, { x: -74, z: 0 }, { x: 52, z: 0 }, { x: 70, z: 0 },
    { x: 73, z: -12 }, { x: -27, z: -17 }, { x: -35, z: -13 }, { x: 8, z: -2 }, { x: -20, z: 2 },
  ];
}

// ------------------------------------------------------------ ground (holes over the underground) + backdrop
function ground(w, M) {
  const E = M_HALF + 24, S = 2, n = (E * 2) / S;
  const nz = createNoise2D(919);
  const pos = [], col = [], uv = [], nor = [], idx = [];
  const c = new THREE.Color(), cA = new THREE.Color('#5d5c58'), cB = new THREE.Color('#4a4842'), cC = new THREE.Color('#6d685e');
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = -E + i * S, z = -E + j * S;
    pos.push(x, 0, z); nor.push(0, 1, 0); uv.push(x / 6, -z / 6);
    c.copy(cA).lerp(cB, clamp(nz(x * 0.05, z * 0.05) * 0.8 + 0.3, 0, 1)).lerp(cC, clamp(nz(x * 0.17 + 30, z * 0.17) * 0.6, 0, 0.5));
    col.push(c.r, c.g, c.b);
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
  // crater ramp surface (sloped quad, rubble coloured)
  const { x0, x1, z0, z1 } = RAMP;
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute([x0, 0, z0, x1, 0, z0, x1, TR, z1, x0, TR, z1], 3));
  rg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 3, 0, 3], 2));
  rg.setIndex([0, 2, 1, 0, 3, 2]);
  rg.computeVertexNormals();
  const ramp = new THREE.Mesh(rg, M.ramp);
  ramp.receiveShadow = true;
  w.objects.add(ramp);
  // floors underground (visual)
  for (const r of [UGR.TH, UGR.WR, UGR.MR, UGR.SA, UGR.SB, UGR.SC]) w.B(r.x0, UG - 0.1, r.z0, r.x1, UG, r.z1, 'mtile', { collide: false });
  for (const r of TRACK) w.B(r.x0, TR - 0.1, r.z0, r.x1, TR, r.z1, 'concreteDark', { collide: false, uvs: 0.4 });
}

// ------------------------------------------------------------ streets (paint only, ground mesh is the asphalt)
function streets(w, K) {
  const side = (x0, z0, x1, z1) => w.B(x0, 0, z0, x1, 0.12, z1, 'concrete', { collide: false, color: '#a8a49a', uvs: 0.3 });
  // sidewalks along the avenue (avenue z −8..8)
  side(-90, -10, -66, -8); side(-56, -10, 90, -8); side(-90, 8, -66, 10); side(-56, 8, 90, 10);
  // dashed centre line + crossings
  for (let x = -88; x < 88; x += 7) if (x < -68 || x > -54) w.B(x, 0.005, -0.1, x + 3.5, 0.012, 0.1, 'paint', { collide: false, color: '#d0c890' });
  for (let i = 0; i < 8; i++) w.B(-1 - 3.5 + i * 1.0, 0.005, -7.5, -1 - 3.0 + i * 1.0, 0.012, 7.5, 'paint', { collide: false, color: '#d8d8d0' });
  for (let i = 0; i < 6; i++) w.B(42 + i * 1.0, 0.005, -7.5, 42.5 + i * 1.0, 0.012, 7.5, 'paint', { collide: false, color: '#d8d8d0' });
  // side streets: kerb lines
  for (const xx of [-54, -48, 50, 56]) w.B(xx - 0.1, 0, -90, xx + 0.1, 0.14, -10, 'concrete', { collide: false, color: '#9a968c' });
  for (const xx of [-54, -48, 50, 56]) w.B(xx - 0.1, 0, 10, xx + 0.1, 0.14, 90, 'concrete', { collide: false, color: '#9a968c' });
  for (const zz of [-72, -66, 50, 56]) w.B(-90, 0, zz - 0.1, 90, 0.14, zz + 0.1, 'concrete', { collide: false, color: '#9a968c' });
  // overhead power lines (visual) along the side streets
  for (let z = -86; z <= 86; z += 14) {
    if (Math.abs(z) < 12) continue;
    for (const xx of [-55, 57]) {
      w.C(xx, 0, z, 0.3, 8.5, 0.3, 'concreteDark');
      w.B(xx - 1.2, 7.6, z - 0.06, xx + 1.2, 7.72, z + 0.06, 'wood', { collide: false });
    }
  }
  for (const xx of [-56.1, -53.9, 55.9, 58.1]) w.B(xx - 0.02, 7.7, -86, xx + 0.02, 7.74, 86, 'paint', { collide: false, color: '#111' });
}

// ------------------------------------------------------------ underground (station + tunnels)
function underground(w, K, M, rt) {
  const H = UG, wh = CEIL - TR;      // walls run from the track bed to the slab
  const uw = (axis, fixed, a0, a1, ops = [], mat = 'mwtile', y0 = TR, h = wh, o = {}) => w.wall(axis, fixed, a0, a1, y0, h, 0.4, mat, ops, o);
  const full = (at, wd) => ({ at, w: wd, y0: 0, y1: wh - 0.05 });
  const dr = (at, wd = 1.3) => ({ at, w: wd, y0: 0.5, y1: 0.5 + 2.2 });   // door on the platform level (wall starts at the track bed)
  // ---- the street slab (lid), minus the open holes
  const lid = [UGR.PH, UGR.TW, UGR.TE, UGR.TH, UGR.WR, UGR.MR, UGR.AL];
  const holes = [UGR.SA, UGR.SB, UGR.SC, CRATER, COLLAPSE];
  for (const r of lid) for (const q of rectMinus(r, holes)) {
    w.B(q.x0, CEIL, q.z0, q.x1, 0, q.z1, 'concreteDark', { uvs: 0.2 });
  }
  // stairway lids where only part is open: (SA/SB/SC are fully open)

  // ---- platform hall
  const P = UGR.PH;
  uw('x', P.z0, P.x0 - 0.2, -24, [dr(-35), dr(-27)]);
  uw('x', P.z0, -24, 24, [{ at: -14, w: 8, y0: 0.5, y1: wh - 0.6 }, { at: 14, w: 8, y0: 0.5, y1: wh - 0.6 }]);
  uw('x', P.z0, 24, P.x1 + 0.2);
  uw('x', P.z1, P.x0 - 0.2, P.x1 + 0.2, [{ at: 18, w: 4, y0: 0.5, y1: wh - 0.05 }]);
  uw('z', P.x0, P.z0, P.z1, [full(0, 8)]);
  uw('z', P.x1, P.z0, P.z1, [full(0, 8)]);
  // platforms (top at UG), edge stripes, columns
  for (const [z0, z1, edge] of [[-10, -4, -4.35], [4, 10, 4.05]]) {
    w.B(P.x0, TR, z0, P.x1, H, z1, 'mtile', { uvs: 0.25 });
    w.B(P.x0, H, edge, P.x1, H + 0.008, edge + 0.3, 'paint', { collide: false, color: '#d0b030' });
  }
  for (let x = -34; x <= 34; x += 8) for (const z of [-7, 7]) {
    if (x === 30 && z === -7) continue;   // knocked down by the collapse
    w.C(x, H, z, 0.7, CEIL - H, 0.7, 'mwtile', { color: '#b9c4bc' });
  }
  // track details (rails, sleepers)
  const railsAt = (x0, x1, zc) => {
    for (const dz of [-0.72, 0.72]) w.B(x0, TR, zc + dz - 0.04, x1, TR + 0.14, zc + dz + 0.04, 'rust', { collide: false });
    for (let x = x0 + 0.3; x < x1; x += 1.6) w.B(x, TR, zc - 1.2, x + 0.25, TR + 0.06, zc + 1.2, 'wood', { collide: false });
  };
  railsAt(-88, 88, -2); railsAt(-88, 88, 2);
  // lamps (platforms + tunnels)
  let li = 0;
  for (let x = -36; x <= 36; x += 6) for (const z of [-7, 7]) { if (inR(COLLAPSE, x, z)) continue; const k = (li++ * 7) % 11; K.lamp(x, CEIL, z, false, k === 3 ? 'flk' : k === 5 || k === 8 ? 'off' : 'on'); }
  for (let x = -84; x < -40; x += 10) K.lamp(x, CEIL, 0, true, x === -64 ? 'off' : x < -70 ? 'red' : 'on');
  for (let x = 46; x < 88; x += 10) K.lamp(x, CEIL, 0, true, x === 66 ? 'flk' : 'on');
  // signs on the hall walls
  rt.signAt(-8, H + 2.6, P.z1 - 0.21, PI); rt.signAt(-8, H + 2.6, P.z0 + 0.21, 0);
  rt.signAt(26, H + 2.6, P.z1 - 0.21, PI);
  // benches
  for (const x of [-30, -14, 2, 22]) w.C(x, H, -9.2, 2.0, 0.45, 0.6, 'wood');
  for (const x of [-26, -2, 30]) w.C(x, H, 9.2, 2.0, 0.45, 0.6, 'wood');
  w.lootAt('jacket', -14, H + 0.45, -9.2, 0.3); w.lootAt('jacket', 30, H + 0.45, 9.2, 2.1);
  w.lootAt('crate', 37.5, H, 9.0, 0.2); w.lootAt('toolbox', -38.6, H, -9.2, PI / 2);

  // ---- abandoned train on the south track (two cars)
  for (const [cx0, cx1] of [[-36, -15.5], [-15, 5.5]]) trainCar(w, K, cx0, cx1, 0.4, 3.8);
  const tf = UG + 0.02;
  w.lootAt('jacket', -28.2, tf + 0.45, 0.75, 0.2); w.lootAt('crate', -21, tf, 2.1, 0.1); w.lootAt('jacket', -7.2, tf + 0.45, 3.4, 2.0);
  w.lootAt('medcase', -12.0, tf, 2.1); w.lootAt('filing', 4.9, tf, 2.1, -PI / 2);
  // maintenance trolley on the north track + debris
  w.C(-6, TR, -2, 2.4, 0.9, 1.8, 'rust'); w.C(-6, TR + 0.9, -2, 1.0, 0.8, 1.0, 'metal');
  w.lootAt('toolbox', -6.4, TR + 1.7, -2.1);
  w.C(16, TR, -1.6, 1.2, 1.2, 1.2, 'wood'); w.C(17.2, TR, -2.6, 1.2, 0.7, 1.0, 'wood');

  // ---- collapsed piece of the avenue: rubble mound (walkable steps) up to the street
  {
    const C = COLLAPSE, n = 11, rise = -TR / n, run = (C.x1 - C.x0 - 0.4) / n;
    for (let i = 0; i < n; i++) w.B(C.x0 + 0.2 + i * run, TR, C.z0 + 0.6, C.x1 - 0.2, TR + (i + 1) * rise, C.z1 - 0.6, 'concreteDark', { uvs: 0.3 });
    const pts = [];
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) pts.push([C.x0 + 0.2 + (i + 0.5) * run + rand(-0.3, 0.3), TR + (i + 1) * rise - 0.35, C.z0 + 1.2 + k * 1.2 + rand(-0.3, 0.3), 0.55 + Math.random() * 0.3]);
    for (let k = 0; k < 14; k++) pts.push([C.x0 - 3 + Math.random() * 3, H + 0.2, -9 + Math.random() * 5, 0.4 + Math.random() * 0.6]);
    rubble(w, pts, M);
    w.B(C.x0 - 2.2, H, -9.0, C.x0, H + 0.6, -5.8, 'concreteDark');   // spill on the platform
    // broken slab edges hanging down + rebar
    w.B(C.x0 - 0.1, CEIL - 0.9, C.z0, C.x0 + 0.5, CEIL, C.z1, 'concreteDark', { collide: false });
    for (let i = 0; i < 6; i++) w.B(C.x0 + i * 1.3, CEIL - 0.6 - Math.random(), C.z1 - 0.05, C.x0 + i * 1.3 + 0.04, CEIL, C.z1, 'rust', { collide: false });
    w.lootAt('crate', 33.2, TR, -2.4, 0.5);
  }

  // ---- ticket hall
  const T = UGR.TH;
  uw('x', T.z0, T.x0 - 0.2, T.x1 + 0.2, [{ at: 0, w: 4, y0: 0.5, y1: wh - 0.05 }]);
  uw('z', T.x0, T.z0, T.z1, [dr(-14)]);
  uw('z', T.x1, T.z0, T.z1);
  for (const x of [-14, -6, 6, 14]) w.C(x, H, -18, 0.6, CEIL - H, 0.6, 'mwtile', { color: '#b9c4bc' });
  // ticket gates (gaps to walk through)
  for (let x = -12; x <= 12; x += 1.6) if (Math.abs(x) > 0.1) w.C(x, H, -16, 0.3, 1.0, 1.4, 'paint', { color: '#8a9090' });
  w.B(-23.8, H, -16.2, -12.6, H + 1.05, -15.8, 'paint', { color: '#7a7e7a' }); w.B(12.6, H, -16.2, 23.8, H + 1.05, -15.8, 'paint', { color: '#7a7e7a' });
  // ticket machines + office counter + kiosk
  for (let x = -20; x <= -8; x += 2.4) w.C(x, H, -25.4, 1.4, 1.8, 0.8, 'paint', { color: '#6a7480' });
  K.counter(8, -25.8, 20, -24.6, H, '#5a6670');
  w.B(8, H + 1.05, -25.8, 20, H + 2.4, -25.7, 'paint', { color: '#2a2e32', collide: false });
  w.lootAt('computer', 12, H + 1.05, -25.3, 0); w.lootAt('filing', 21.4, H, -25.4); w.lootAt('jacket', 16, H + 1.05, -25.0, 1.1);
  K.counter(-4, -12.6, 3, -11.4, H, '#7a5a3a');   // kiosk
  w.lootAt('crate', -2.4, H, -13.4, 0.3); w.lootAt('crate', 22.8, H, -11.2, 0.4);
  for (let x = -18; x <= 18; x += 6) for (const z of [-22, -13]) K.lamp(x, CEIL, z, false, (x + z) % 4 === 0 ? 'off' : 'on');
  // stairways (north to the plaza, south to the avenue's south side)
  stairway(w, K, UGR.SA, 'n');
  stairway(w, K, UGR.SB, 's');

  // ---- staff rooms (west) + locked signal room
  const S = UGR.WR;
  uw('x', S.z0, S.x0 - 0.2, S.x1 + 0.2, [], 'concrete');
  uw('z', S.x0, S.z0, S.z1, [], 'concrete');
  w.wall('z', -30, -16, -10, H, CEIL - H, 0.2, 'paint', [D(-13, 1.2)], { color: '#9a9e96' });
  w.wall('x', -16, -40, -30, H, CEIL - H, 0.2, 'paint', [], { color: '#9a9e96' });
  for (const z of [-15.4, -14.6]) w.C(-39.5, H, z + 1.6, 0.6, 1.9, 0.7, 'paint', { color: '#4a5a6a' });   // lockers
  for (let x = -39; x <= -33; x += 0.75) w.C(x, H, -15.6, 0.7, 1.9, 0.6, 'paint', { color: x < -36 ? '#4a5a6a' : '#5a6a4a' });
  w.lootAt('jacket', -34.5, H, -11.0, 0.4); w.lootAt('medcase', -39.5, H, -11.5, PI / 2);
  K.desk(-27, H, -21.5, true); w.lootAt('filing', -24.6, H, -23.4, -PI / 2); w.lootAt('toolbox', -29.4, H, -11.0);
  K.lamp(-35, CEIL, -13, false, 'flk'); K.lamp(-27, CEIL, -18, true, 'on');
  addLockedRoom(w, {
    id: 'met_signal', name: '信号制御室', key: 'kc_met_sig',
    x0: -40, z0: -24, x1: -30, z1: -16, y0: H, h: CEIL - H, t: 0.2, walls: 'e', roof: false, floor: false, mat: 'concrete',
    door: { side: 'e', at: -20, w: 1.2, h: 2.2, color: '#3a5a48' },
    loot: [
      { type: 'computer', table: 'lk_server', x: -37.0, y: H + 0.75, z: -23.3 }, { type: 'safe', table: 'lk_safe', x: -39.3, z: -16.9, rot: PI / 2 },
      { type: 'military', table: 'lk_military', x: -31.0, z: -23.3 }, { type: 'filing', x: -39.3, z: -20.2, rot: PI / 2 },
      { type: 'toolbox', x: -33.6, y: H + 0.75, z: -23.2 },
    ],
    props: (ww) => {
      ww.B(-39.8, H, -23.9, -31.8, H + 0.75, -22.7, 'paint', { color: '#3a3f44' });   // control desk
      ww.B(-39.8, H + 0.75, -23.95, -31.8, H + 2.6, -23.85, 'paint', { color: '#1d2227' });
      for (let i = 0; i < 9; i++) ww.B(-39.4 + i * 0.85, H + 1.4 + (i % 3) * 0.3, -23.84, -39.0 + i * 0.85, H + 1.5 + (i % 3) * 0.3, -23.8, i % 4 ? 'mlampRed' : 'mlampOn', { collide: false });
      K.lamp(-35, CEIL, -20, false, 'on');
    },
  });

  // ---- west tunnel: crater ramp, cave-in, niche
  const TW = UGR.TW;
  uw('x', TW.z0, TW.x0 - 0.2, TW.x1, [{ at: -61, w: 10, y0: 0, y1: wh }, { at: -77, w: 6, y0: 0, y1: 3.2 }], 'concrete');
  uw('x', TW.z1, TW.x0 - 0.2, TW.x1, [], 'concrete');
  uw('z', TW.x0, TW.z0, TW.z1, [], 'concrete');
  // retaining walls of the crater ramp (from the track bed up to a rim at street level)
  for (const x of [RAMP.x0, RAMP.x1]) w.wall('z', x, RAMP.z0, RAMP.z1 + 0.2, TR, -TR + 0.9, 0.5, 'concreteDark');
  w.wall('x', CRATER.z1, CRATER.x0 - 0.25, CRATER.x1 + 0.25, CEIL, 1.4, 0.5, 'concreteDark');   // south rim (street)
  {
    const pts = [];
    for (let i = 0; i < 40; i++) { const x = rand(-65.5, -56.5), z = rand(0.5, 3.8); pts.push([x, TR + 0.05, z, 0.3 + Math.random() * 0.5]); }
    for (let i = 0; i < 40; i++) { const x = rand(-65.5, -56.5), z = rand(-23, -4.5); pts.push([x, metroHeight(x, z) + 0.05, z, 0.25 + Math.random() * 0.5]); }
    for (let i = 0; i < 30; i++) pts.push([rand(-88, -84), TR + rand(0, 4), rand(-3.8, 3.8), 0.7 + Math.random() * 0.9]);   // cave-in
    rubble(w, pts, M);
  }
  w.B(-88, TR, -4, -84.6, CEIL, -0.4, 'concreteDark'); w.B(-88, TR, 2.6, -84.2, CEIL, 4, 'concreteDark');   // cave-in (gap at z −0.4..2.6)
  w.B(-88, TR + 2.6, -0.4, -86.5, CEIL, 2.6, 'concreteDark');
  // niche (hidden stash)
  const A = UGR.AL;
  uw('x', A.z0, A.x0 - 0.2, A.x1 + 0.2, [], 'concrete', TR, 3.2);
  uw('z', A.x0, A.z0, A.z1, [], 'concrete', TR, 3.2);
  uw('z', A.x1, A.z0, A.z1, [], 'concrete', TR, 3.2);
  w.B(A.x0, TR + 3.2, A.z0, A.x1, CEIL, A.z1, 'concrete');
  w.lootAt('military', -77, TR, -7.4); w.lootAt('crate', -79.3, TR, -5.0, PI / 2); w.lootAt('medcase', -74.7, TR, -7.5);
  K.lamp(-77, TR + 3.2, -6, false, 'red');
  w.lootAt('crate', -46, TR, 3.3, 0.1); w.lootAt('toolbox', -70, TR, -3.5);
  // derailed maintenance car (cover in the tunnel)
  w.B(-52, TR, -3.6, -46, TR + 2.4, -0.4, 'paint', { color: '#5a5a3a' });
  w.B(-52.1, TR + 1.3, -3.62, -46.1, TR + 2.0, -0.38, 'paint', { color: '#222', collide: false });

  // ---- east tunnel + substation + vent shaft
  const TE = UGR.TE;
  uw('x', TE.z0, TE.x0, TE.x1 + 0.2, [{ at: 70, w: 4, y0: 0, y1: 3.2 }], 'concrete');
  uw('x', TE.z1, TE.x0, TE.x1 + 0.2, [], 'concrete');
  uw('z', TE.x1, TE.z0, TE.z1, [], 'concrete');
  for (let x = 46; x < 86; x += 6) w.C(x, TR, 0, 0.5, CEIL - TR, 0.5, 'concrete');   // centre columns
  w.C(58, TR, 2.2, 1.4, 1.0, 2.4, 'wood'); w.C(58, TR + 1.0, 2.2, 1.2, 0.7, 1.2, 'wood');
  w.lootAt('crate', 61, TR, 2.8, 0.2);
  // vent shaft at the east end (ladder + grate glow)
  w.B(83.5, CEIL, -1.8, 87.8, 0.2, 1.8, 'concreteDark', { collide: false });
  for (let y = TR + 0.4; y < CEIL; y += 0.35) w.B(87.4, y, -0.4, 87.6, y + 0.05, 0.4, 'rust', { collide: false });
  for (const z of [-0.45, 0.45]) w.B(87.4, TR, z - 0.03, 87.6, CEIL, z + 0.03, 'rust', { collide: false });
  K.lamp(85, CEIL, 0, true, 'on');
  // substation room
  const Mr = UGR.MR;
  uw('x', Mr.z0, Mr.x0 - 0.2, Mr.x1 + 0.2, [{ at: 80, w: 4, y0: 0.5, y1: wh - 0.05 }], 'concrete');
  uw('z', Mr.x0, Mr.z0, Mr.z1, [], 'concrete');
  uw('z', Mr.x1, Mr.z0, Mr.z1, [], 'concrete');
  for (const [cx, cz] of [[67, -16], [72, -16], [67, -9], [72, -9]]) { w.C(cx, H, cz, 3.0, 2.6, 2.2, 'metal'); w.C(cx, H + 2.6, cz, 0.4, 1.0, 0.4, 'rust', { collide: false }); }
  w.B(76, H, -19.7, 77.6, H + 2.2, -18.9, 'paint', { color: '#5a5f55' });
  w.lootAt('toolbox', 77.8, H, -6.0); w.lootAt('computer', 76.8, H + 0.75, -12.4, -PI / 2); K.desk(77.4, H, -12.5, true);
  w.lootAt('crate', 64.8, H, -5.2, 0.3); w.lootAt('safe', 81.2, H, -15.0, -PI / 2);
  K.lamp(70, CEIL, -12.5, false, 'flk'); K.lamp(78, CEIL, -9, true, 'on');
  stairway(w, K, UGR.SC, 'n', 'concrete');
}

/** Straight stair from the underground floor (UG) up to the street (0), climbing towards `dir`. */
function stairway(w, K, r, dir, mat = 'mwtile') {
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
  K.lamp(cx, CEIL, dir === 'n' ? r.z1 + 1.2 : r.z0 - 1.2, false, 'on');
}

/** Train car between x0..x1 on the track at z0..z1 (floor at platform height, doors on both sides). */
function trainCar(w, K, x0, x1, z0, z1) {
  const fl = UG + 0.02, top = fl + 2.5, col = { color: '#8a8e86' }, band = { color: '#2a6a5a', collide: false };
  w.B(x0, TR, z0, x1, fl, z1, 'metal');                       // underframe + floor
  w.B(x0, fl, z0 + 0.05, x1, fl + 0.01, z1 - 0.05, 'floor', { collide: false });
  w.B(x0 - 0.05, top, z0 - 0.05, x1 + 0.05, top + 0.18, z1 + 0.05, 'paint', col);   // roof
  const L = x1 - x0, doorsS = [0.2, 0.5, 0.8].map((k) => x0 + L * k), doorsN = [0.35, 0.65].map((k) => x0 + L * k);
  const side = (z, doors) => {
    const segs = []; let cur = x0;
    for (const d of doors) { segs.push([cur, d - 0.65]); cur = d + 0.65; }
    segs.push([cur, x1]);
    for (const [a, b] of segs) {
      w.B(a, fl, z - 0.06, b, fl + 0.95, z + 0.06, 'paint', col);                    // below the windows
      w.B(a, fl + 1.85, z - 0.06, b, top, z + 0.06, 'paint', col);                   // above
      for (let x = a; x < b - 0.3; x += 2.2) w.B(x, fl + 0.95, z - 0.06, Math.min(b, x + 0.25), fl + 1.85, z + 0.06, 'paint', col);   // window posts
      w.B(a, fl + 0.5, z - 0.07, b, fl + 0.7, z + 0.07, 'paint', band);
    }
    for (const d of doors) w.B(d - 0.65, fl + 2.1, z - 0.06, d + 0.65, top, z + 0.06, 'paint', col);   // door header
  };
  side(z1, doorsS); side(z0, doorsN);
  for (const x of [x0, x1]) { w.B(x - 0.06, fl, z0, x + 0.06, top, z0 + 1.0, 'paint', col); w.B(x - 0.06, fl, z1 - 1.0, x + 0.06, top, z1, 'paint', col); w.B(x - 0.06, fl + 2.1, z0, x + 0.06, top, z1, 'paint', col); }
  // bench seats along both sides (between doors)
  for (let x = x0 + 1.2; x < x1 - 1.0; x += 3.3) {
    if (doorsS.some((d) => Math.abs(d - x) < 1.4)) continue;
    w.B(x - 1.0, fl, z1 - 0.65, x + 1.0, fl + 0.45, z1 - 0.1, 'paint', { color: '#4a5a6a' });
    w.B(x - 1.0, fl, z0 + 0.1, x + 1.0, fl + 0.45, z0 + 0.65, 'paint', { color: '#4a5a6a' });
  }
  for (let x = x0 + 2; x < x1 - 1; x += 4) K.lamp(x, top, (z0 + z1) / 2, false, x > -5 ? 'off' : 'flk');
}

// ------------------------------------------------------------ station plaza (street, above the ticket hall)
function plaza(w, K) {
  for (const q of rectMinus(R(-26, -44, 26, -10), [UGR.SA])) w.B(q.x0, 0, q.z0, q.x1, 0.04, q.z1, 'mtile', { collide: false, uvs: 0.25 });
  // north stairway canopy (open at the north end)
  const r = UGR.SA;
  for (const [x, z] of [[r.x0 - 0.4, r.z0 - 0.5], [r.x1 + 0.4, r.z0 - 0.5], [r.x0 - 0.4, r.z1], [r.x1 + 0.4, r.z1]]) w.C(x, 0, z, 0.2, 2.9, 0.2, 'metal');
  w.B(r.x0 - 0.8, 2.9, r.z0 - 1.0, r.x1 + 0.8, 3.1, r.z1 + 0.4, 'paint', { color: '#3a5a6a' });
  const s = UGR.SB;
  w.B(s.x0 - 0.8, 2.9, s.z0 - 0.4, s.x1 + 0.8, 3.1, s.z1 + 1.0, 'paint', { color: '#3a5a6a' });
  for (const [x, z] of [[s.x0 - 0.4, s.z0], [s.x1 + 0.4, s.z0], [s.x0 - 0.4, s.z1 + 0.5], [s.x1 + 0.4, s.z1 + 0.5]]) w.C(x, 0, z, 0.2, 2.9, 0.2, 'metal');
  // planters, bus shelter, kiosk, clock post
  for (const [x, z] of [[-16, -30], [16, -30], [-16, -40], [16, -40], [-8, -14], [8, -14]]) { w.C(x, 0, z, 3.2, 0.7, 1.4, 'concrete'); w.C(x, 0.7, z, 3.0, 0.08, 1.2, 'paint', { color: '#3a4a2a', collide: false }); }
  w.B(-23, 0, -13.2, -15, 2.6, -12.9, 'paint', { color: '#4a5560' }); w.B(-23.3, 2.6, -14.6, -14.7, 2.75, -12.6, 'paint', { color: '#5a6a70' });
  w.C(-19, 0, -13.6, 5, 0.45, 0.5, 'wood');
  K.counter(18, -22, 22, -19, 0, '#7a3a2a'); w.B(17.8, 2.4, -22.2, 22.2, 2.6, -18.8, 'paint', { color: '#a84a3a' });
  for (const [x, z] of [[18, -22], [22, -22], [18, -19], [22, -19]]) w.C(x, 0, z, 0.12, 2.4, 0.12, 'metal', { collide: false });
  w.lootAt('crate', 20, 0, -23.0, 0.2);
  w.C(-6, 0, -42, 0.25, 4.2, 0.25, 'metal'); w.C(-6, 4.2, -42, 0.9, 0.9, 0.25, 'paint', { color: '#e8e4d8' });
  // street-level station sign over the north stairway
  w.rt.bigSign(0, 3.75, r.z1 + 0.35);
  // police box (over the staff rooms)
  building(w, K, { x0: -41, z0: -25, x1: -31, z1: -16, floors: 1, mat: 'paint', color: '#c8c8bc', doors: [{ side: 'e', at: -20, w: 1.3 }], wins: { n: false }, inside: () => {
    K.desk(-36, 0, -21, true); w.lootAt('weaponbox', -40.2, 0, -18.0, PI / 2); w.lootAt('filing', -37.0, 0, -24.4); w.lootAt('jacket', -33, 0, -17.2, 0.6);
    w.C(-39.6, 0, -23.3, 1.4, 1.9, 0.6, 'paint', { color: '#3a4a5a' });
  } });
  w.B(-31.1, 2.4, -21.2, -30.9, 2.8, -18.8, 'mlampRed', { collide: false });
  // convenience store
  building(w, K, { x0: -46, z0: -42, x1: -30, z1: -30, floors: 1, fh: 3.6, mat: 'paint', color: '#d8d4c8', doors: [{ side: 'e', at: -36, w: 2.2 }, { side: 's', at: -34, w: 1.3 }], wins: { e: [WIN(-32, 2.8, 0.4, 2.6), WIN(-40, 2.8, 0.4, 2.6)] }, inside: () => {
    for (const z of [-39.5, -36.5, -33.5]) K.shelf(-44.5, z, 7, 0, 1.6, 0.8);
    K.counter(-34, -41.4, -31, -40.4, 0, '#6a6e72');
    w.lootAt('crate', -45.0, 0, -31.0); w.lootAt('medcase', -32.0, 1.0, -40.9); w.lootAt('computer', -33.2, 1.0, -40.9);
  } });
}

// ------------------------------------------------------------ generic multi-storey building
/**
 * def: { x0,z0,x1,z1, floors, fh, mat, color, doors:[{side,at,w,h}], wins:{n,s,e,w: false|[ops]},
 *        stairs:{sx, sz, toRoof}, open (parking decks), roof:'flat', inside(level, y) }
 * Stairs: two lanes (x sx..sx+1.4 and sx+1.4..sx+2.8) running north (sz-run..sz); flights alternate lanes.
 */
function building(w, K, d) {
  const { x0, z0, x1, z1 } = d, n = d.floors || 1, fh = d.fh || FH, mat = d.mat || 'brick';
  const o = d.color ? { color: d.color } : {};
  const st = d.stairs;
  const run = Math.ceil(fh / 0.24) * 0.32;
  const top = st ? (st.toRoof ? n : n - 1) : 0;   // number of flights
  const lane = (k) => (k % 2 === 0 ? { a: st.sx, b: st.sx + SW } : { a: st.sx + SW, b: st.sx + 2 * SW });
  const hole = (L) => { const ln = lane(L - 1); return { x0: ln.a, x1: ln.b, z0: st.sz - run, z1: st.sz }; };
  // ground floor (visual)
  for (const q of rectMinus({ x0, z0, x1, z1 }, d.groundHoles || [])) w.B(q.x0, 0, q.z0, q.x1, 0.04, q.z1, d.floorMat || 'floor', { collide: false });
  // walls / decks
  for (let L = 0; L < n; L++) {
    const y = L * fh;
    if (d.open) {
      for (let x = x0 + 0.3; x <= x1 - 0.2; x += 7.5) for (let z = z0 + 0.3; z <= z1 - 0.2; z += 7.5) w.C(x, y, z, 0.6, fh - 0.3, 0.6, 'concrete');
      if (L > 0) for (const [ax, f, a0, a1] of [['x', z0, x0, x1], ['x', z1, x0, x1], ['z', x0, z0, z1], ['z', x1, z0, z1]]) w.wall(ax, f, a0, a1, y, 1.05, 0.25, 'concrete');
      continue;
    }
    const ops = {};
    for (const side of ['n', 's', 'e', 'w']) {
      const horiz = side === 'n' || side === 's';
      const a0 = horiz ? x0 : z0, a1 = horiz ? x1 : z1;
      const list = [];
      if (L === 0) for (const dd of d.doors || []) if (dd.side === side) list.push(D(dd.at, dd.w || 1.3, dd.h || 2.25));
      const custom = d.wins?.[side];
      if (custom === false) { /* blank wall */ } else if (Array.isArray(custom) && L === 0) list.push(...custom);
      else {
        for (let a = a0 + 2.2; a <= a1 - 2.2; a += 3.6) {
          if (list.some((p) => Math.abs(p.at - a) < (p.w / 2 + 1.0))) continue;
          if (st && L <= top && !horiz && Math.abs((side === 'w' ? x0 : x1) - (st.sx + SW)) < 2 && a > st.sz - run - 0.8 && a < st.sz + 0.8) continue;
          list.push(WIN(a, 1.4, L === 0 ? 1.0 : 0.9, 2.3));
        }
      }
      ops[side] = list;
    }
    w.wall('x', z0, x0 - 0.15, x1 + 0.15, y, fh, 0.3, mat, ops.n, o);
    w.wall('x', z1, x0 - 0.15, x1 + 0.15, y, fh, 0.3, mat, ops.s, o);
    w.wall('z', x0, z0 + 0.15, z1 - 0.15, y, fh, 0.3, mat, ops.w, o);
    w.wall('z', x1, z0 + 0.15, z1 - 0.15, y, fh, 0.3, mat, ops.e, o);
  }
  // slabs (levels 1..n; level n = roof)
  for (let L = 1; L <= n; L++) {
    const holes = st && L <= top ? [hole(L)] : [];
    for (const r of rectMinus({ x0, z0, x1, z1 }, holes)) {
      w.B(r.x0, L * fh - 0.3, r.z0, r.x1, L * fh, r.z1, L === n ? 'concreteDark' : 'concrete', { uvs: 0.2 });
      if (L < n) w.B(r.x0, L * fh, r.z0, r.x1, L * fh + 0.012, r.z1, d.floorMat || 'floor', { collide: false });
    }
  }
  // roof parapet
  if (!d.open) {
    const y = n * fh;
    w.wall('x', z0, x0 - 0.15, x1 + 0.15, y, 1.0, 0.3, mat, [], o);
    w.wall('x', z1, x0 - 0.15, x1 + 0.15, y, 1.0, 0.3, mat, [], o);
    w.wall('z', x0, z0 + 0.15, z1 - 0.15, y, 1.0, 0.3, mat, [], o);
    w.wall('z', x1, z0 + 0.15, z1 - 0.15, y, 1.0, 0.3, mat, [], o);
    if (d.roofProps !== false) { w.C(x0 + (x1 - x0) * 0.7, y, z0 + (z1 - z0) * 0.3, 1.6, 1.4, 1.2, 'metal'); }
  } else {
    const y = n * fh;
    for (const [ax, f, a0, a1] of [['x', z0, x0, x1], ['x', z1, x0, x1], ['z', x0, z0, z1], ['z', x1, z0, z1]]) w.wall(ax, f, a0, a1, y, 1.05, 0.25, 'concrete');
  }
  // stairs + rails
  if (st) {
    for (let k = 0; k < top; k++) {
      const ln = lane(k), cx = (ln.a + ln.b) / 2;
      if (k % 2 === 0) w.stairs(cx, st.sz, 'n', SW, fh, k * fh, 'concrete');
      else w.stairs(cx, st.sz - run, 's', SW, fh, k * fh, 'concrete');
    }
    for (let L = 0; L <= top; L++) {
      const y = L * fh;
      if (L > 0) K.rail(st.sx + SW - 0.03, st.sz - run, st.sx + SW + 0.03, st.sz, y);
      K.rail(st.sx + 2 * SW, st.sz - run, st.sx + 2 * SW + 0.06, st.sz, y);
      if (L === top && L > 0) {   // close the far end of the last hole
        const ln = lane(L - 1), endZ = (L - 1) % 2 === 0 ? st.sz : st.sz - run;
        K.rail(ln.a, endZ - 0.03, ln.b, endZ + 0.03, y);
      }
    }
  }
  // lamps (unpowered)
  for (let L = 0; L < n; L++) K.lamp((x0 + x1) / 2, (L + 1) * fh - 0.3, (z0 + z1) / 2, false, 'off');
  if (d.inside) for (let L = 0; L < n; L++) d.inside(L, L * fh);
}

// ------------------------------------------------------------ street buildings
function buildings(w, K) {
  // ---- N1 mixed-use block (3F + roof)
  building(w, K, {
    x0: -46, z0: -62, x1: -30, z1: -46, floors: 3, mat: 'concrete', color: '#b8b2a4',
    doors: [{ side: 's', at: -38, w: 1.4 }, { side: 'e', at: -54, w: 1.3 }], stairs: { sx: -45.85, sz: -48.0, toRoof: true },
    inside: (L, y) => {
      w.wall('z', -38, -61.85, -52.6, y, FH - 0.3, 0.2, 'paint', [D(-55, 1.2)], { color: '#9a958a' });
      if (L === 0) { K.counter(-36, -61.4, -31, -60.4, 0); w.lootAt('jacket', -33, 1.0, -61, 0.5); w.lootAt('crate', -31.2, 0, -50.0, 0.3); w.lootAt('filing', -37.6, 0, -61.3); }
      if (L === 1) { K.desk(-34, y, -57); K.desk(-34, y, -50); w.lootAt('computer', -34.5, y + 0.75, -57.1); w.lootAt('filing', -30.8, y, -61.3, -PI / 2); w.lootAt('jacket', -42, y, -58, 1.4); }
      if (L === 2) { K.desk(-34, y, -54, true); w.lootAt('safe', -31.0, y, -61.2, -PI / 2); w.lootAt('filing', -37.6, y, -61.3); w.lootAt('computer', -33.8, y + 0.75, -53.4, -PI / 2); w.lootAt('jacket', -42.5, y, -60.5, 0.2); }
    },
  });
  // ---- N2 row shops (2F): pawn shop (locked vault) + diner
  building(w, K, {
    x0: -24, z0: -62, x1: 0, z1: -48, floors: 2, mat: 'wood', doors: [{ side: 's', at: -14, w: 2.6 }, { side: 's', at: -6, w: 1.3 }],
    wins: { s: [WIN(-20, 3, 0.6, 2.3), WIN(-9.5, 2.2, 0.6, 2.3)] }, stairs: { sx: -2.95, sz: -49.8 },
    inside: (L, y) => {
      if (L === 0) {
        K.counter(-22, -52.6, -16, -51.8, 0, '#5a4a3a'); K.shelf(-23.5, -49, 6, 0, 1.8, 0.6, '#6a5a48');
        w.lootAt('jacket', -18, 1.0, -52.2, 0.3); w.lootAt('filing', -13.0, 0, -55.4, PI); w.lootAt('crate', -8.0, 0, -61.0);
      }
      if (L === 1) { for (const x of [-20, -12]) { w.C(x, y, -52, 2.0, 0.5, 1.0, 'wood'); } w.lootAt('jacket', -20, y + 0.5, -52, 0.9); w.lootAt('crate', -23.0, y, -61.0); w.lootAt('medcase', -8.0, y, -61.2); }
    },
  });
  addLockedRoom(w, {
    id: 'met_pawn', name: '質屋 金庫室', key: 'key_met_pawn',
    x0: -24, z0: -62, x1: -14, z1: -56, y0: 0, h: FH - 0.3, t: 0.2, walls: 'se', roof: false, floor: false, mat: 'brick',
    door: { side: 's', at: -19, w: 1.1, h: 2.1, color: '#5a5048' },
    loot: [
      { type: 'safe', table: 'lk_safe', x: -23.2, z: -61.2, rot: PI / 2 }, { type: 'safe', x: -21.8, z: -61.3 },
      { type: 'weaponbox', table: 'lk_weapons', x: -16.0, z: -61.3 }, { type: 'filing', x: -14.6, z: -59.0, rot: -PI / 2 },
      { type: 'crate', table: 'lk_cache', x: -23.4, z: -57.4, rot: PI / 2 },
    ],
    props: () => { K.shelf(-20.6, -61.4, 3.6, 0, 1.8, 0.5, '#4a4642'); },
  });
  building(w, K, {
    x0: 0.3, z0: -62, x1: 24, z1: -48, floors: 2, mat: 'wood', color: '#c8bca8', doors: [{ side: 's', at: 8, w: 2.2 }, { side: 'e', at: -52, w: 1.3 }],
    wins: { s: [WIN(14, 3.2, 0.8, 2.3), WIN(20, 3.2, 0.8, 2.3)] }, stairs: { sx: 0.45, sz: -49.8 },
    inside: (L, y) => {
      if (L === 0) {
        K.counter(10, -58, 22, -57, 0, '#7a6a52');
        for (const [x, z] of [[8, -53], [13, -53], [18, -53]]) { w.C(x, 0, z, 1.6, 0.75, 1.0, 'wood'); }
        w.lootAt('crate', 22.8, 0, -61.0); w.lootAt('jacket', 13, 0.75, -53, 2.2); w.lootAt('toolbox', 11.0, 0, -61.2);
      }
      if (L === 1) { w.wall('x', -55, 4, 23.85, y, FH - 0.3, 0.2, 'paint', [D(12, 1.2)], { color: '#a89c88' }); w.lootAt('jacket', 18, y, -59, 0.4); w.lootAt('filing', 23.3, y, -50.5, -PI / 2); w.lootAt('medcase', 6.0, y, -61.2); }
    },
  });
  // ---- N3 hotel (4F + roof)
  building(w, K, {
    x0: 30, z0: -48, x1: 46, z1: -24, floors: 4, mat: 'brick', doors: [{ side: 'w', at: -36, w: 2.6 }, { side: 's', at: 34, w: 1.3 }],
    stairs: { sx: 43.05, sz: -26.8, toRoof: true },
    inside: (L, y) => {
      if (L === 0) {
        K.counter(32, -44, 38, -43, 0, '#5a3a2a'); w.C(36, 0, -30, 2.4, 0.45, 0.9, 'paint', { color: '#5a2a2a' }); w.C(32.5, 0, -27, 0.9, 0.45, 2.4, 'paint', { color: '#5a2a2a' });
        w.lootAt('computer', 35, 1.0, -43.6, PI); w.lootAt('filing', 30.8, 0, -47.0, PI / 2); w.lootAt('jacket', 36, 0.45, -30, 0.3);
        return;
      }
      w.wall('x', -38, 30.15, 42.6, y, FH - 0.3, 0.2, 'paint', [D(33, 1.1), D(39.5, 1.1)], { color: '#b8a888' });
      w.wall('z', 36, -47.85, -38, y, FH - 0.3, 0.2, 'paint', [], { color: '#b8a888' });
      w.C(33, y, -44.5, 2.0, 0.55, 2.2, 'paint', { color: '#d8d4c8' }); w.C(40.5, y, -44.5, 2.0, 0.55, 2.2, 'paint', { color: '#d8d4c8' });
      const lt = [['jacket', 33, -42.4], ['crate', 44.6, -46.8], ['filing', 30.8, -46.8], ['medcase', 38.8, -47.2]];
      const [t1, ax, az] = lt[L % 4];
      w.lootAt(t1, ax, y, az, 0.4);
      if (L === 3) w.lootAt('safe', 45.0, y, -39.4, -PI / 2);
      if (L === 2) w.lootAt('weaponbox', 41.0, y, -36.5, 0.2);
    },
  });
  // ---- E1 maintenance office (2F) with the service stair down to the substation
  building(w, K, {
    x0: 62, z0: -34, x1: 86, z1: -14, floors: 2, mat: 'concrete', color: '#a6aaa0', doors: [{ side: 'w', at: -26, w: 1.4 }, { side: 's', at: 72, w: 3.4, h: 3.0 }, { side: 'n', at: 70, w: 1.3 }],
    stairs: { sx: 62.15, sz: -16.3 }, groundHoles: [UGR.SC],
    inside: (L, y) => {
      if (L === 0) {
        w.C(72, 0, -24, 5, 0.9, 2.2, 'metal'); w.lootAt('toolbox', 70.5, 0.9, -24); w.lootAt('toolbox', 85.4, 0, -32.6, -PI / 2);
        K.shelf(66, -33.4, 8, 0, 2.2, 0.8, '#3a4a5a'); w.lootAt('crate', 74.6, 0, -32.8); w.lootAt('jacket', 84.6, 0, -16.0, 0.4);
        w.B(77.3, 0, -28.6, 82.7, 0.05, -27.6, 'paint', { collide: false, color: '#c8a020' });   // stripes at the stair head
      }
      if (L === 1) {
        w.wall('z', 74, -33.85, -14.15, y, FH - 0.3, 0.2, 'paint', [D(-24, 1.2)], { color: '#9aa096' });
        K.desk(68, y, -30); K.desk(68, y, -24); K.desk(80, y, -26, true);
        w.lootAt('computer', 67.6, y + 0.75, -30.1); w.lootAt('filing', 85.4, y, -33.2, -PI / 2); w.lootAt('filing', 74.6, y, -33.4); w.lootAt('jacket', 80, y + 0.75, -25.5, 0.6);
      }
    },
  });
  // ---- NE open parking decks (2 decks + roof)
  building(w, K, {
    x0: 60, z0: -64, x1: 88, z1: -40, floors: 2, fh: 3.2, open: true, floorMat: 'asphalt', stairs: { sx: 61.0, sz: -41.2, toRoof: true },
    inside: (L, y) => {
      K.car(70, y, -58, 'z'); K.car(76, y, -58, 'z', 'van'); K.car(82, y, -48, 'z');
      if (L === 0) { K.car(70, 0, -46, 'z'); w.lootAt('crate', 86.6, 0, -62.6); }
      if (L === 1) { w.lootAt('jacket', 70.4, y + 1.0, -58.4, 0.2); w.lootAt('crate', 86.6, y, -62.4); w.lootAt('toolbox', 64.5, y, -62.8); }
    },
  });
  K.car(74, 6.4, -50, 'x'); w.lootAt('military', 84, 6.4, -61.6);
  // ---- NW temple + cemetery
  building(w, K, {
    x0: -84, z0: -62, x1: -70, z1: -50, floors: 1, fh: 4.2, mat: 'wood', color: '#8a6a4a', doors: [{ side: 's', at: -77, w: 3.0, h: 2.6 }], wins: { n: false, e: false, w: false }, roofProps: false,
    inside: () => { w.C(-77, 0, -60, 4, 1.0, 1.4, 'wood'); w.lootAt('jacket', -77, 1.0, -60, 0.1); w.lootAt('crate', -83.2, 0, -51.0); w.lootAt('safe', -71.0, 0, -61.2, -PI / 2); },
  });
  w.B(-86, 4.2, -64, -68, 4.5, -48, 'paint', { color: '#3a3a36' });   // wide eaves
  for (let x = -86; x <= -60; x += 2.6) for (let z = -44; z <= -32; z += 3) if ((x * 7 + z) % 5 !== 0) w.C(x, 0, z, 0.6, 1.0 + ((x + z) % 3) * 0.15, 0.3, 'concrete', { color: '#8a8a84' });
  w.wall('x', -46, -88, -60, 0, 1.1, 0.4, 'concrete', [{ at: -77, w: 3, y0: 0, y1: 1.2 }], { color: '#7a786e' });
  w.wall('z', -60, -46, -30, 0, 1.1, 0.4, 'concrete', [{ at: -38, w: 3, y0: 0, y1: 1.2 }], { color: '#7a786e' });
  // ---- W two-storey house (by the crater)
  building(w, K, {
    x0: -86, z0: -26, x1: -72, z1: -12, floors: 2, mat: 'wood', color: '#9a8a72', doors: [{ side: 'e', at: -16, w: 1.2 }, { side: 's', at: -82, w: 1.2 }],
    stairs: { sx: -85.85, sz: -13.8 },
    inside: (L, y) => {
      if (L === 0) { K.counter(-80, -25.6, -74, -24.8, 0); w.lootAt('jacket', -78, 0, -20, 0.4); w.lootAt('medcase', -72.6, 0, -25.2, -PI / 2); }
      else { w.lootAt('filing', -72.6, y, -25.2, -PI / 2); w.lootAt('crate', -78, y, -25.0); }
    },
  });
  // ---- S1 covered market (1F)
  building(w, K, {
    x0: -44, z0: 20, x1: -14, z1: 44, floors: 1, fh: 5.0, mat: 'metal', doors: [{ side: 'n', at: -36, w: 3.2, h: 3 }, { side: 'n', at: -22, w: 3.2, h: 3 }, { side: 's', at: -29, w: 3.2, h: 3 }, { side: 'e', at: 32, w: 2, h: 2.6 }],
    inside: () => {
      for (let x = -40; x <= -18; x += 7) for (const z of [26, 33, 39]) { w.C(x, 0, z, 4.0, 0.95, 1.6, 'wood'); w.B(x - 2.2, 2.2, z - 1.0, x + 2.2, 2.3, z + 1.0, 'tarp', { collide: false }); }
      w.lootAt('crate', -40, 0.95, 26, 0.2); w.lootAt('jacket', -26, 0.95, 33, 1.0); w.lootAt('crate', -19, 0, 42.6, 0.3); w.lootAt('medcase', -43.2, 0, 42.6, PI / 2);
      w.lootAt('toolbox', -33, 0.95, 39); w.lootAt('crate', -26, 0, 21.4, 0.2);
    },
  });
  // ---- S2 apartments (3F + roof)
  building(w, K, {
    x0: 6, z0: 24, x1: 30, z1: 44, floors: 3, mat: 'concrete', color: '#c2bcae', doors: [{ side: 'n', at: 12, w: 1.4 }, { side: 'e', at: 28, w: 1.3 }],
    stairs: { sx: 6.15, sz: 41.8, toRoof: true },
    inside: (L, y) => {
      w.wall('z', 18, 24.15, 43.85, y, FH - 0.3, 0.2, 'paint', [D(30, 1.1), D(39, 1.1)], { color: '#a8a090' });
      w.wall('x', 34, 18, 29.85, y, FH - 0.3, 0.2, 'paint', [D(24, 1.1)], { color: '#a8a090' });
      w.C(26, y, 27, 2.0, 0.5, 1.6, 'paint', { color: '#6a5a4a' }); w.C(26, y, 40, 1.6, 0.75, 0.9, 'wood');
      const L2 = [['jacket', 26, 27.2], ['crate', 29.3, 42.6], ['medcase', 20, 42.8]][L];
      w.lootAt(L2[0], L2[1], y + (L2[0] === 'jacket' ? 0.5 : 0), L2[2], 0.3);
      w.lootAt(L % 2 ? 'filing' : 'crate', 16, y, 24.8, PI);
      if (L === 2) w.lootAt('safe', 29.2, y, 35.0, -PI / 2);
    },
  });
  // ---- arcade (1F)
  building(w, K, {
    x0: 34, z0: 18, x1: 48, z1: 40, floors: 1, fh: 4.4, mat: 'paint', color: '#6a5a7a', doors: [{ side: 'w', at: 26, w: 3.0 }, { side: 'n', at: 44, w: 1.3 }], wins: { w: [WIN(34, 3, 0.4, 2.6)] },
    inside: () => {
      for (let z = 21; z <= 37; z += 4) for (const x of [38, 43]) w.C(x, 0, z, 0.9, 1.8, 0.9, 'paint', { color: ['#3a2a5a', '#5a2a3a', '#2a4a5a'][(z / 4 | 0) % 3] });
      K.counter(44, 38, 47.4, 39.4, 0, '#3a3a4a'); w.lootAt('computer', 46.4, 1.0, 38.6); w.lootAt('jacket', 40.5, 0, 33, 0.8); w.lootAt('crate', 47.2, 0, 18.8);
    },
  });
  // ---- SE warehouse (1F, tall)
  building(w, K, {
    x0: 60, z0: 18, x1: 86, z1: 44, floors: 1, fh: 6.5, mat: 'metal', doors: [{ side: 'w', at: 31, w: 4.5, h: 4.2 }, { side: 'n', at: 74, w: 1.3 }], wins: { s: false, w: false },
    inside: () => {
      for (const z of [24, 30, 36]) K.shelf(64, z, 18, 0, 3.2, 1.2, '#2f5a8a');
      for (const [x, z] of [[63, 41], [66, 41], [83, 21]]) { w.C(x, 0, z, 1.2, 0.14, 1.0, 'wood'); w.C(x, 0.14, z, 1.1, 1.0, 1.0, 'wood'); }
      w.lootAt('crate', 72, 1.55, 24.0); w.lootAt('weaponbox', 84, 0, 41.8); w.lootAt('crate', 79, 0, 33.2, 0.2); w.lootAt('toolbox', 62.0, 0, 19.0); w.lootAt('military', 75, 0, 41.8);
    },
  });
  // ---- SW bathhouse (1F)
  building(w, K, {
    x0: -86, z0: 20, x1: -62, z1: 42, floors: 1, fh: 4.0, mat: 'paint', color: '#c8c0b0', doors: [{ side: 'n', at: -74, w: 2.0 }, { side: 'e', at: 36, w: 1.3 }],
    inside: () => {
      w.wall('z', -74, 26, 41.85, 0, 3.7, 0.2, 'paint', [D(28, 1.2)], { color: '#b8c4c8' });
      for (const x0 of [-84, -72]) { w.B(x0, 0, 33, x0 + 10, 0.6, 33.3, 'mwtile'); w.B(x0, 0, 40.6, x0 + 10, 0.6, 40.9, 'mwtile'); w.B(x0, 0, 33, x0 + 0.3, 0.6, 40.9, 'mwtile'); w.B(x0 + 9.7, 0, 33, x0 + 10, 0.6, 40.9, 'mwtile'); w.B(x0 + 0.3, 0.05, 33.3, x0 + 9.7, 0.1, 40.6, 'paint', { collide: false, color: '#4a6a7a' }); }
      K.counter(-70, 21, -64, 22, 0, '#6a5a48'); for (let x = -85; x <= -78; x += 0.8) w.C(x, 0, 27, 0.7, 1.9, 0.5, 'paint', { color: '#7a6a52' });
      w.lootAt('jacket', -80, 0, 28.0, 0.4); w.lootAt('medcase', -63, 0, 41.2, -PI / 2); w.lootAt('filing', -62.6, 0, 24.5, -PI / 2); w.lootAt('crate', -85.2, 0, 21.2);
    },
  });
  // ---- row houses (south + north strips): a few enterable, the rest solid
  const house = (x0, z0, x1, z1, h, enter, doorSide, doorAt, loot) => {
    if (enter) {
      building(w, K, { x0, z0, x1, z1, floors: 1, fh: 3.2, mat: 'wood', color: ['#8a7a62', '#7a6a5a', '#9a8a70'][Math.abs(Math.round(x0 / 8)) % 3], doors: [{ side: doorSide, at: doorAt, w: 1.2 }], roofProps: false, inside: loot });
      w.B(x0 - 0.6, 3.2, z0 - 0.6, x1 + 0.6, 3.45, z1 + 0.6, 'paint', { color: '#4a4440' });
    } else {
      w.B(x0, 0, z0, x1, h, z1, 'brick');
      w.B(x0 - 0.3, h, z0 - 0.3, x1 + 0.3, h + 0.3, z1 + 0.3, 'concreteDark');
      for (let x = x0 + 1.5; x < x1 - 1; x += 3) for (let y = 1.2; y < h - 1; y += 3.2) {
        w.B(x, y, z0 - 0.02, x + 1.1, y + 1.3, z0, 'paint', { collide: false, color: '#1e2226' });
        w.B(x, y, z1, x + 1.1, y + 1.3, z1 + 0.02, 'paint', { collide: false, color: '#1e2226' });
      }
    }
  };
  house(-86, 60, -70, 72, 7, true, 'n', -78, () => { w.lootAt('crate', -85, 0, 71); w.lootAt('jacket', -74, 0, 64, 0.5); });
  house(-62, 60, -48, 74, 9.5, false);
  house(-40, 60, -26, 72, 6.4, true, 'n', -33, () => { w.lootAt('filing', -26.6, 0, 70.8, -PI / 2); w.lootAt('toolbox', -39.2, 0, 61.0); });
  house(-18, 60, -2, 74, 11, false);
  house(6, 60, 20, 72, 6.4, true, 'n', 13, () => { w.lootAt('crate', 19, 0, 71); w.lootAt('medcase', 7, 0, 71, PI / 2); });
  house(28, 60, 44, 76, 8, false);
  house(52, 60, 66, 72, 6.4, true, 'w', 66, () => { w.lootAt('jacket', 60, 0, 64, 0.2); w.lootAt('crate', 65, 0, 71); });
  house(72, 60, 88, 78, 12, false);
  house(-86, -88, -66, -76, 10, false);
  house(-58, -88, -44, -76, 6.4, true, 's', -51, () => { w.lootAt('crate', -57, 0, -87); w.lootAt('filing', -44.6, 0, -86.6, -PI / 2); });
  house(-38, -88, -26, -76, 9, false);
  house(-14, -88, 0, -76, 6.4, true, 's', -7, () => { w.lootAt('jacket', -4, 0, -84, 0.4); w.lootAt('toolbox', -13.2, 0, -87.2); });
  house(8, -88, 26, -76, 12, false);
  house(32, -88, 46, -76, 6.4, true, 's', 39, () => { w.lootAt('crate', 45, 0, -87); w.lootAt('medcase', 33, 0, -87, PI / 2); });
}

// ------------------------------------------------------------ perimeter: backdrop blocks + invisible walls
function perimeter(w) {
  const H = M_HALF, Rn = mulberry32(31337);
  const gaps = { n: [[-24, -16]], e: [[-4, 4]], s: [[-48, -40]], w: [[-40, -32]] };
  const row = (side) => {
    let a = -H - 10;
    while (a < H + 10) {
      const len = 8 + Rn() * 10, b = Math.min(H + 10, a + len), h = 9 + Rn() * 14;
      const g = gaps[side].find(([g0, g1]) => b > g0 && a < g1);
      const segs = g ? [[a, g[0]], [g[1], b]] : [[a, b]];
      for (const [s0, s1] of segs) {
        if (s1 - s0 < 0.5) continue;
        const col = ['#6a645a', '#7a7468', '#5a5650', '#8a8274'][Math.floor(Rn() * 4)];
        if (side === 'n') w.B(s0, 0, -H - 14, s1, h, -H - 1, 'brick', { color: col });
        if (side === 's') w.B(s0, 0, H + 1, s1, h, H + 14, 'brick', { color: col });
        if (side === 'w') w.B(-H - 14, 0, s0, -H - 1, h, s1, 'brick', { color: col });
        if (side === 'e') w.B(H + 1, 0, s0, H + 14, h, s1, 'brick', { color: col });
      }
      a = b + 0.02;
    }
    // gap: barricade + invisible blocker behind the extract
    for (const [g0, g1] of gaps[side]) {
      const blk = { visible: false, noBullet: true };
      if (side === 'n') { w.B(g0, 0, -H - 8, g1, 6, -H - 7, 'concrete', blk); w.B(g0, 0, -H - 5, g0 + 2, 1.1, -H - 4, 'concrete'); }
      if (side === 's') { w.B(g0, 0, H + 7, g1, 6, H + 8, 'concrete', blk); w.B(g1 - 2, 0, H + 4, g1, 1.1, H + 5, 'concrete'); }
      if (side === 'w') { w.B(-H - 8, 0, g0, -H - 7, 6, g1, 'concrete', blk); }
      if (side === 'e') { w.B(H + 7, 0, g0, H + 8, 6, g1, 'concrete', blk); for (const z of [-3, 3]) w.C(H + 4, 0, z, 0.6, 0.9, 2.2, 'concrete'); }
    }
  };
  for (const s of ['n', 's', 'e', 'w']) row(s);
}

// ------------------------------------------------------------ street clutter
function scatter(w, K) {
  const Rn = mulberry32(2718);
  // avenue: wrecks, bus, barricades
  K.car(-30, 0, -3, 'x', 'bus'); K.car(-12, 0, 4.5, 'x'); K.car(10, 0, -4.5, 'x', 'van'); K.car(54, 0, 3, 'x'); K.car(74, 0, -4, 'x');
  K.car(-80, 0, 5, 'x', 'van'); K.car(-44, 0, -5, 'x'); K.car(22, 0, 3.8, 'x');
  for (const [x, z, a] of [[-40, 0, false], [44, -2, false], [44, 3, false], [64, 0, false], [-74, -2, false], [0, 0, true]]) K.barrier(x, z, a);
  // side streets
  K.car(-51, 0, -30, 'z'); K.car(-51, 0, 38, 'z', 'van'); K.car(53, 0, -20, 'z'); K.car(53, 0, 26, 'z'); K.car(-20, 0, -69, 'x'); K.car(30, 0, 53, 'x', 'van'); K.car(-60, 0, 53, 'x');
  const free = (x, z, r) => { for (const b of w.phys.near(x, z, r)) if (b.y1 > 0.1 && b.y0 < 2) return false; return true; };
  let placed = 0;
  for (let i = 0; i < 600 && placed < 60; i++) {
    const x = (Rn() * 2 - 1) * (M_HALF - 4), z = (Rn() * 2 - 1) * (M_HALF - 4);
    if (metroHeight(x, z) !== 0 && !(Math.abs(z) < 8)) continue;
    if ([...w.rt.navMasks, RAMP, CRATER].some((r) => inR({ x0: r.x0 - 2, z0: r.z0 - 2, x1: r.x1 + 2, z1: r.z1 + 2 }, x, z))) continue;
    if (!free(x, z, 2.6)) continue;
    const k = Rn();
    if (k < 0.3) K.barrier(x, z, Rn() < 0.5);
    else if (k < 0.5) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 12), new THREE.MeshStandardMaterial({ color: ['#2a4a6a', '#6a2a2a', '#3a4a2a', '#555'][Math.floor(Rn() * 4)], roughness: 0.6, metalness: 0.4 }));
      m.position.set(x, 0.45, z); m.castShadow = m.receiveShadow = true; w.objects.add(m);
      w.B(x - 0.3, 0, z - 0.3, x + 0.3, 0.9, z + 0.3, 'metal', { visible: false });
    } else if (k < 0.66) { w.C(x, 0, z, 1.2, 1.1, 0.9, 'paint', { color: '#3a5a3a' }); }      // trash bins
    else if (k < 0.82) { w.C(x, 0, z, 1.2, 1.2, 1.2, 'wood'); if (Rn() < 0.4) w.lootAt('crate', x + 0.95, 0, z); }
    else { w.C(x, 0, z, 0.6, 1.9, 0.6, 'paint', { color: '#b03a2a' }); }                     // vending machine
    placed++;
  }
  // collapsed avenue: barriers around the hole
  const C = COLLAPSE;
  for (let x = C.x0; x <= C.x1; x += 2.4) { w.C(x, 0, C.z0 - 0.5, 2.2, 0.9, 0.6, 'concrete'); w.C(x, 0, C.z1 + 0.5, 2.2, 0.9, 0.6, 'concrete'); }
  w.C(C.x0 - 0.5, 0, (C.z0 + C.z1) / 2, 0.6, 0.9, 4.4, 'concrete');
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

  signAt(x, y, z, rotY) {
    const tex = canvasTexture(128, (c, W, H) => {
      c.fillStyle = '#e6e8e2'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#2a6a5a'; c.fillRect(0, H - 22, W, 22);
      c.fillStyle = '#1a1c1e'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = 'bold 64px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'; c.fillText('霧ヶ崎', W / 2, H * 0.36, W - 30);
      c.font = '24px "Bahnschrift", sans-serif'; c.fillStyle = '#4a4e50'; c.fillText('KIRIGASAKI — LOOP LINE', W / 2, H * 0.66, W - 30);
    }, { w: 512, h: 160 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.0), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, emissive: new THREE.Color('#ffffff'), emissiveMap: tex, emissiveIntensity: 0.25 }));
    m.position.set(x, y, z); m.rotation.y = rotY; this.w.objects.add(m);
  }

  bigSign(x, y, z) {
    const tex = canvasTexture(128, (c, W, H) => {
      c.fillStyle = '#1e2a30'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#2a8a6a'; c.beginPath(); c.arc(70, H / 2, 46, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.font = 'bold 56px "Bahnschrift", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('M', 70, H / 2 + 2);
      c.textAlign = 'left'; c.fillStyle = '#e6e2d6';
      c.font = 'bold 50px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'; c.fillText('霧ヶ崎駅', 136, H * 0.38, W - 150);
      c.font = '22px "Bahnschrift", sans-serif'; c.fillStyle = '#9aa4a8'; c.fillText('KIRIGASAKI STA. — 環状線', 138, H * 0.74, W - 150);
    }, { w: 512, h: 128 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
    m.position.set(x, y, z); m.rotation.y = PI; this.w.objects.add(m);
    const b = m.clone(); b.rotation.y = 0; b.position.z -= 0.02; this.w.objects.add(b);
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
    if (this.bossSpawned) setTimeout(() => { if (game.state === 'raid' && Math.random() < 0.5) game.hud?.toast('情報：地下駅の改札付近で武装集団の目撃情報あり', 'warn'); }, 5600);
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
      if (this.ugK > 0.005 || this.hemiTouched) { hemi.intensity = base * lerp(1, 0.07, this.ugK); this.hemiTouched = this.ugK > 0.005; }
    }
    // the sun and the (image based) environment light do not reach below the slab either
    const sun = this.w.sun;
    if (sun && W) { if (this.sunBase == null || !this.ugTouched) this.sunBase = sun.intensity; if (this.ugK > 0.005 || this.ugTouched) { sun.intensity = this.sunBase * lerp(1, 0.15, this.ugK); this.ugTouched = this.ugK > 0.005; } }
    if (g.scene && this.envBase == null) this.envBase = g.scene.environmentIntensity ?? 1;
    if (g.scene && (this.ugK > 0.005 || this.envTouched)) { if (!this.envTouched) this.envBase = g.scene.environmentIntensity ?? 1; g.scene.environmentIntensity = this.envBase * lerp(1, 0.12, this.ugK); this.envTouched = this.ugK > 0.005; }
    if (this.ugK > 0.01 && g.weather?.active) g.renderer.toneMappingExposure *= lerp(1, 0.92, this.ugK);
    // flickering tubes
    const flk = Math.sin(this.t * 23) + Math.sin(this.t * 7.3) > 1.2 || Math.random() < 0.03;
    this.M.lampFlk.emissiveIntensity = flk ? 0.05 : 1.4;
    // point-light pool follows the lamps nearest to the camera (only near the underground)
    this.lightT -= dt;
    if (this.lightT <= 0) {
      this.lightT = 0.25;
      const near = cam.y < 1.5 ? this.lamps.map((l) => ({ l, d: (l.x - cam.x) ** 2 + (l.z - cam.z) ** 2 + ((l.y - cam.y) * 2) ** 2 })).sort((a, b) => a.d - b.d).slice(0, this.pool.length) : [];
      this.pool.forEach((p, i) => {
        const e = near[i];
        if (e && e.d < 60 * 60) { p.position.set(e.l.x, e.l.y, e.l.z); p.userData.flk = e.l.flk; p.userData.on = true; } else { p.userData.on = false; p.position.y = -50; }
      });
    }
    for (const p of this.pool) p.intensity = p.userData.on ? (p.userData.flk && flk ? 0.4 : 7) : 0;
  }
}

// ============================================================ guard posts (upper floors / roofs, src/guard-posts.js)
{
  const N = PI, S = 0, E = PI / 2, W = -PI / 2;
  POSTS.metro = [
    { x: 38, y: 4 * FH, z: -36, yaw: W, to: { x: 38, z: -44 }, kind: 'guard', p: 0.55, arc: 0.7 },   // hotel roof
    { x: 33, y: 3 * FH, z: -30, yaw: W, kind: 'drifter', p: 0.5 },                                  // hotel 4F
    { x: -36, y: 3 * FH, z: -50, yaw: S, kind: 'drifter', p: 0.45, arc: 1.0 },                      // mixed-use block roof
    { x: -33, y: FH, z: -53.5, yaw: E, kind: 'drifter', p: 0.45 },                                   // mixed-use block 2F
    { x: 24, y: 3 * FH, z: 28, yaw: N, kind: 'drifter', p: 0.5, arc: 1.0 },                         // apartments roof
    { x: 22, y: 2 * FH, z: 30, yaw: N, kind: 'drifter', p: 0.4 },                                    // apartments 3F
    { x: 66, y: 3.2, z: -50, yaw: N, to: { x: 79, z: -50 }, kind: 'drifter', p: 0.6 },               // parking deck 2
    { x: 70, y: 6.4, z: -44, yaw: S, kind: 'guard', p: 0.5, arc: 1.1 },                              // parking roof
    { x: 80, y: FH, z: -30, yaw: S, kind: 'drifter', p: 0.45 },                                      // maintenance office 2F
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
    ['銭湯', -74, 31], ['ゲームセンター', 41, 29], ['交番', -36, -20],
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
    const marks = [[0, -30, '地下鉄入口'], [18, 14, '地下鉄入口'], [80, -24, '保守階段'], [-61, -14, '崩落スロープ'], [32, -5, '瓦礫']];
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
