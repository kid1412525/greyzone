// ============================================================
// GREYZONE — 北方研究施設 / NORTHERN RESEARCH SITE (second map).
// Built with the same World helper API as 旧第七物流区画 (B / C / wall / shell / stairs / lootAt ...).
//  • 研究棟 (research building): B1 parking + utility, 1F labs/offices/lobby, 2F, roof.
//    Two switchback stairwells (B1 → roof), slabs with stairwell holes.
//  • 地下搬出トンネル: freight tunnel from B1 north under the fence. Extract, needs the
//    emergency power switch in the B1 generator room (shutter opens, lights come on, loud).
//  • 屋上ヘリポート: rooftop pickup. Pay carried cash at the radio → helicopter arrives,
//    waits a limited time, then leaves for good (one-time).
//  • Fenced yard: guard towers, gatehouse, vehicle hall, warehouse, container yard,
//    dormitory, substation + water tower, quarantine camp, fuel tanks, material yard.
// Height profile (terrain.js setTerrainProfile): flat ground, B1 pit under the building,
// open ramp and the tunnel.
// ============================================================
import * as THREE from 'three';
import { createNoise2D, mulberry32 } from '../noise.js';
import { canvasTexture, glowTexture, clamp, lerp, shuffle } from '../utils.js';
import { registerSurface } from '../surfaces.js';   // PBR texture sets (medium/high quality)
import { ITEMS, LOOT_TABLES } from '../items.js';
import { addLockedRoom } from '../doors.js';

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
const FAC_KEYS = {
  kc_fac_srv: {
    name: '研究棟サーバー室カード〈青〉', short: '青カード', type: 'key', card: true, w: 1, h: 1, uses: 8, price: 185000, buyMul: 2.2,
    opens: 'fac_server', opensName: '研究棟1階 サーバー室', area: '北方研究施設', color: '#3a78c0',
    desc: '北方研究施設・研究棟1階のサーバー室に対応する認証カード。研究データとGPUが残されているという。',
  },
  key_fac_arc: {
    name: '研究棟 資料室の鍵', short: '資料室', type: 'key', w: 1, h: 1, uses: 15, price: 64000, buyMul: 2.4,
    opens: 'fac_archive', opensName: '研究棟2階 資料室', area: '北方研究施設', color: '#a08458',
    desc: '北方研究施設・研究棟2階の資料室の鍵。撤収時に持ち出せなかった機密資料と金庫が眠る。',
  },
};
const FAC_KEY_DROPS = {
  filing: [['key_fac_arc', 0.5], ['kc_fac_srv', 0.15]],
  jacket: [['key_fac_arc', 0.25]],
  safe: [['kc_fac_srv', 0.5]],
  computer: [['kc_fac_srv', 0.15]],
};
for (const [id, d] of Object.entries(FAC_KEYS)) if (!ITEMS[id]) ITEMS[id] = d;
for (const [table, list] of Object.entries(FAC_KEY_DROPS)) {
  const t = LOOT_TABLES[table];
  if (t) for (const e of list) if (!t.items.some((x) => x[0] === e[0])) t.items.push(e);
}

// ------------------------------------------------------------ materials (created once, shared by rebuilds)
let MATS = null;
function mats(w) {
  if (!MATS) {
    const tile = canvasTexture(256, (c, W, H) => {
      c.fillStyle = '#c3c6bf'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '60,60,55' : '255,255,250'},${Math.random() * 0.08})`; c.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 5, 2 + Math.random() * 5); }
      for (let i = 0; i < 6; i++) { c.fillStyle = `rgba(90,80,60,${Math.random() * 0.12})`; c.beginPath(); c.arc(Math.random() * W, Math.random() * H, 10 + Math.random() * 30, 0, 7); c.fill(); }
      c.strokeStyle = 'rgba(70,72,68,0.45)'; c.lineWidth = 2;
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
    const gravel = canvasTexture(256, (c, W, H) => {
      c.fillStyle = '#c8c8c4'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 2600; i++) { const v = 120 + Math.random() * 135; c.fillStyle = `rgba(${v},${v},${v - 6},${0.25 + Math.random() * 0.4})`; c.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 3, 1 + Math.random() * 3); }
    });
    MATS = {
      tile: new THREE.MeshStandardMaterial({ map: tile, roughness: 0.55 }),
      fence: new THREE.MeshStandardMaterial({ map: chain, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6 }),
      lamp: new THREE.MeshStandardMaterial({ color: '#cfd3c8', emissive: new THREE.Color('#fff2d8'), emissiveIntensity: 0.06, roughness: 0.4 }),
      lampRed: new THREE.MeshStandardMaterial({ color: '#3a1010', emissive: new THREE.Color('#ff2a18'), emissiveIntensity: 1.5 }),
      led: new THREE.MeshStandardMaterial({ color: '#0b120d', emissive: new THREE.Color('#36ff74'), emissiveIntensity: 1.1, roughness: 0.4 }),
      ground: new THREE.MeshStandardMaterial({ vertexColors: true, map: gravel, roughness: 1 }),
      ramp: new THREE.MeshStandardMaterial({ color: '#7a7a76', roughness: 0.95 }),
      tank: new THREE.MeshStandardMaterial({ color: '#a9aea6', roughness: 0.6, metalness: 0.4 }),
      heli: new THREE.MeshStandardMaterial({ color: '#3c4436', roughness: 0.6, metalness: 0.35 }),
      heliDark: new THREE.MeshStandardMaterial({ color: '#16191a', roughness: 0.4, metalness: 0.5 }),
      glass: new THREE.MeshStandardMaterial({ color: '#283338', roughness: 0.1, metalness: 0.8 }),
    };
    registerSurface(MATS.tile, 'tile_light', { tint: 2.2 });
    registerSurface(MATS.ground, 'gravel', { uvm: 8 });   // ground UVs: x / 8
  }
  if (MATS.ramp.map !== w.M.asphalt.map) { MATS.ramp.map = w.M.asphalt.map; MATS.ramp.needsUpdate = true; }
  registerSurface(MATS.ramp, 'asphalt', { tint: 0.9 });
  Object.assign(w.M, { tile: MATS.tile, fence: MATS.fence, lamp: MATS.lamp, lampRed: MATS.lampRed, led: MATS.led });
  return MATS;
}

// ------------------------------------------------------------ small helpers
const D = (at, wd = 1.2, h = 2.25) => ({ at, w: wd, y0: 0, y1: h });
const WIN = (at, wd = 2.2, y0 = 1.0, y1 = 2.4) => ({ at, w: wd, y0, y1 });
const IWC = { color: '#a3a89e' };
const PI = Math.PI;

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

function makeKit(w) {
  const K = {
    slab(r, top, mat = 'tile') {
      w.B(r.x0, top - SLAB, r.z0, r.x1, top, r.z1, 'concreteDark');
      w.B(r.x0, top, r.z0, r.x1, top + 0.012, r.z1, mat, { collide: false });
    },
    iw(axis, fixed, a0, a1, L, ops = [], o = IWC, mat = 'paint') { w.wall(axis, fixed, a0, a1, L, WH, 0.2, mat, ops, o); },
    lamp(x, y, z, alongZ = false, red = false) {
      if (alongZ) w.B(x - 0.15, y - 0.06, z - 0.6, x + 0.15, y, z + 0.6, red ? 'lampRed' : 'lamp', { collide: false });
      else w.B(x - 0.6, y - 0.06, z - 0.15, x + 0.6, y, z + 0.15, red ? 'lampRed' : 'lamp', { collide: false });
    },
    desk(x, y, z, rot = false) { if (rot) w.C(x, y, z, 0.8, 0.75, 1.6, 'wood'); else w.C(x, y, z, 1.6, 0.75, 0.8, 'wood'); },
    bench(x, y, z, wd, dp, color = '#7d8580') {
      w.C(x, y, z, wd, 0.86, dp, 'paint', { color });
      w.C(x, y + 0.86, z, wd + 0.04, 0.05, dp + 0.04, 'paint', { color: '#2c2f30', collide: false });
    },
    /** Shelving along x from x0 (length len) centred on z. */
    rack(x0, z, len, y, h = 2.6, depth = 1.0, color = '#2f5a8a') {
      for (let i = 0; i <= len + 0.01; i += len / Math.max(1, Math.round(len / 2.4))) {
        w.C(x0 + i, y, z - depth / 2 + 0.05, 0.08, h, 0.08, 'paint', { color });
        w.C(x0 + i, y, z + depth / 2 - 0.05, 0.08, h, 0.08, 'paint', { color });
      }
      for (const sy of [0.12, 1.1, 2.0, h - 0.06]) if (sy < h) w.B(x0, y + sy, z - depth / 2, x0 + len, y + sy + 0.05, z + depth / 2, 'paint', { color: '#8a6a3a', collide: sy > 0.5 });
      w.B(x0, y, z - depth / 2, x0 + len, y + 1.15, z + depth / 2, 'wood', { visible: false, noBullet: true });
      const R = w.rnd;
      for (let i = 0.3; i < len - 0.7; i += 1.1) for (const sy of [1.15, 2.05]) if (sy < h - 0.4 && R() < 0.55) w.C(x0 + i + 0.4, y + sy, z, 0.7 + R() * 0.3, 0.35 + R() * 0.4, depth * 0.7, 'wood', { collide: false });
    },
    /** Simple car/van/truck at height y. along: 'z' or 'x'. */
    car(x, y, z, along = 'z', kind = 'car', color = null) {
      const R = w.rnd;
      const col = color || ['#5a6a5a', '#6a5a4a', '#3a4a5a', '#7a7a72', '#5a2a2a', '#9a9a92', '#2f3a2f'][Math.floor(R() * 7)];
      const P = (lx0, y0, lz0, lx1, y1, lz1, mat, o) => (along === 'z' ? w.B(x + lx0, y + y0, z + lz0, x + lx1, y + y1, z + lz1, mat, o) : w.B(x + lz0, y + y0, z + lx0, x + lz1, y + y1, z + lx1, mat, o));
      if (kind === 'van') {
        P(-1.0, 0.35, -2.6, 1.0, 2.3, 2.6, 'paint', { color: color || '#c8c8c0' });
        P(-0.95, 1.5, 2.6, 0.95, 2.1, 2.62, 'paint', { color: '#2a2e30', collide: false });
      } else {
        P(-0.9, 0.3, -2.2, 0.9, 1.0, 2.2, 'paint', { color: col });
        P(-0.85, 1.0, -1.0, 0.85, 1.5, 1.1, 'paint', { color: '#2a2e30' });
      }
      for (const [wx, wz] of [[-0.95, -1.5], [0.95, -1.5], [-0.95, 1.5], [0.95, 1.5]]) P(wx - 0.12, 0, wz - 0.33, wx + 0.12, 0.66, wz + 0.33, 'paint', { color: '#1a1a1a', collide: false });
    },
  };
  return K;
}

// ============================================================ build
/** Build the whole map into World `w` (called from the World constructor). */
export function buildFacility(w) {
  const M = mats(w);
  const K = makeKit(w);
  w.half = F_HALF;
  const rt = new FacilityRuntime(w, M);
  w.rt = rt;
  w.mapView = MAP_VIEW;

  ground(w, M);
  roads(w);
  researchBuilding(w, K, M, rt);
  tunnel(w, K, M, rt);
  perimeter(w, K);
  towers(w);
  gatehouse(w, K);
  vehicleHall(w, K);
  warehouse(w, K);
  containerYard(w);
  dormitory(w, K);
  substation(w, K, M);
  quarantineCamp(w);
  northYard(w, K, M);
  southYard(w, K, M);
  scatter(w, K);
  forest(w);

  w.extracts = [
    { name: '正門ゲート', x: 0, z: 110.6, r: 4.5 },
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
    { x: -21, z: -44 }, { x: 21, z: -40 },
    // yard
    { x: 0, z: 92 }, { x: -48, z: 0 }, { x: -28, z: 12 }, { x: 62, z: 24 }, { x: 40, z: 44 }, { x: -78, z: -38 }, { x: -80, z: 8 }, { x: -80, z: -76 },
    { x: 80, z: -34 }, { x: 56, z: -74 }, { x: -74, z: 74 }, { x: -24, z: -74 }, { x: 22, z: -74 }, { x: 78, z: 78 }, { x: 24, z: 70 }, { x: -24, z: 66 },
    { x: 90, z: 10 }, { x: -96, z: 40 }, { x: 48, z: -50 }, { x: -50, z: -60 },
  );
  // camp: commander of the quarantine camp + guards, two guards in the building lobby/security
  w.botSpawns.push({ x: -74, z: 74, kind: 'boss' }, { x: -70, z: 70, kind: 'guard' }, { x: -78, z: 78, kind: 'guard' }, { x: -26, z: -24, kind: 'guard' });
}

// ------------------------------------------------------------ ground + snowy berm outside the fence
function ground(w, M) {
  const E = F_HALF + 4, S = 2, n = (E * 2) / S;
  const nz = createNoise2D(5151);
  const pos = [], col = [], uv = [], nor = [], idx = [];
  const c = new THREE.Color(), cG = new THREE.Color('#6e6d66'), cS = new THREE.Color('#d3d8db'), cD = new THREE.Color('#544f47');
  const tint = (x, z, snowBias) => {
    const s = nz(x * 0.03, z * 0.03) * 0.6 + nz(x * 0.13, z * 0.13) * 0.4 + snowBias;
    c.copy(cG).lerp(cD, clamp(nz(x * 0.05 + 40, z * 0.05) * 0.8, 0, 0.6)).lerp(cS, clamp((s - 0.1) * 2.0, 0, 0.9));
    return c;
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
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const g = new THREE.Mesh(geo, M.ground);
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
    const t = tint(x, z, 0.5);
    bc[i * 3] = t.r; bc[i * 3 + 1] = t.g; bc[i * 3 + 2] = t.b;
  }
  bg.setAttribute('color', new THREE.BufferAttribute(bc, 3));
  bg.computeVertexNormals();
  const berm = new THREE.Mesh(bg, M.ground);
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
    const y = facilityHeight(0, z) + 0.02;
    w.B(x0 + 0.4, y, z, x1 - 0.4, y + 0.03, z + 0.12, 'paint', { collide: false, color: '#c8a020' });
  }
  w.B(MB.x0, L_B1 - 0.1, MB.z0, MB.x1, L_B1, MB.z1, 'concreteDark', { collide: false, uvs: 0.18 });
  w.B(TUN.x0, L_B1 - 0.1, TUN.z0, TUN.x1, L_B1, TUN.z1, 'concreteDark', { collide: false });
}

function roads(w) {
  const r = (x0, z0, x1, z1) => w.B(x0, 0, z0, x1, 0.03, z1, 'asphalt', { collide: false, uvs: 0.12 });
  r(-4, -16, 4, 114);           // gate → lobby
  r(-104, 40, 104, 48);          // east-west
  r(-50, -64, -44, 40);          // west service road
  r(34, -64, 40, 40);            // east service road
  r(-50, -64, 40, -58);          // behind the building
  r(-60, -12, -36, 14);          // parking lot
  r(-36, 6, -24, 14);            // ramp approach
  r(44, 36, 80, 40);             // vehicle hall apron
  r(-92, -26, -50, -20);         // warehouse apron
  for (let z = -10; z < 114; z += 9) w.B(-0.12, 0.03, z, 0.12, 0.035, z + 4, 'paint', { collide: false, color: '#c8c090' });
  for (let x = -100; x < 104; x += 9) w.B(x, 0.03, 43.88, x + 4, 0.035, 44.12, 'paint', { collide: false, color: '#c8c090' });
  for (let x = -58; x < -38; x += 3) w.B(x, 0.03, -2, x + 0.12, 0.035, 4.5, 'paint', { collide: false, color: '#d8d8d0' });   // parking bays
}

// ------------------------------------------------------------ research building
function researchBuilding(w, K, M, rt) {
  const { x0, x1, z0, z1 } = MB;
  const outer = (L, ops, h = FH) => {
    w.wall('x', z0, x0 - 0.2, x1 + 0.2, L, h, 0.4, 'concrete', ops.n || []);
    w.wall('x', z1, x0 - 0.2, x1 + 0.2, L, h, 0.4, 'concrete', ops.s || []);
    w.wall('z', x0, z0 + 0.2, z1 - 0.2, L, h, 0.4, 'concrete', ops.w || []);
    w.wall('z', x1, z0 + 0.2, z1 - 0.2, L, h, 0.4, 'concrete', ops.e || []);
  };
  // ---- slabs (1F floor = B1 ceiling, 2F, roof) with stairwell holes
  const holes = WELLS.map((W) => ({ x0: W.x0, x1: W.x1, z0: WN, z1: WS - 1.6 }));
  for (const [L, mat] of [[L_1F, 'tile'], [L_2F, 'tile'], [L_RF, 'asphalt']]) for (const r of rectMinus(MB, holes)) K.slab(r, L, mat);
  // ---- stairwells (switchback, B1 → roof)
  for (const W of WELLS) {
    for (const L of [L_B1, L_1F, L_2F]) {
      flight(w, W.a, WS - 1.6, -1, L, L);
      w.B(W.x0, L, WN, W.x1, L + 2.1, WN + 1.6, 'concrete');
      flight(w, W.b, WN + 1.6, 1, L + 2.1, L === L_B1 ? L : L + 2.1);
      K.lamp((W.x0 + W.x1) / 2, L + WH, WS - 0.8, false, L === L_B1);
    }
    w.B(W.d0, L_B1, WN + 1.6, W.d1, L_RF + 1.1, WS - 1.6, 'paint', { color: '#5d625a' });            // divider between flights
    w.B(W.a - 0.7, L_RF, WS - 1.65, W.a + 0.7, L_RF + 1.0, WS - 1.55, 'paint', { color: '#c8a020' }); // roof rail
    const west = W.x0 < 0;
    w.shell(W.x0 - (west ? 0.3 : 0.1), WN - 0.1, W.x1 + (west ? 0.1 : 0.3), WS + 0.1, L_RF, 2.8, { t: 0.2, mat: 'concrete', roofMat: 'concreteDark', floor: false, ops: { s: [D(W.door, 1.2, 2.2)] } });
  }

  // =========================== B1 (parking + utility)
  const B1 = L_B1;
  outer(B1, { s: [{ at: (RAMP.x0 + RAMP.x1) / 2, w: RAMP.x1 - RAMP.x0 - 0.4, y0: 0, y1: 3.4 }], n: [{ at: (TUN.x0 + TUN.x1) / 2, w: TUN.x1 - TUN.x0 - 0.4, y0: 0, y1: 3.4 }] });
  const cw = { color: '#7b7e78' };
  K.iw('x', -36, -36, -32.6, B1, [D(WELLS[0].door, 2.4)], cw);
  K.iw('z', -32.7, -51.8, -36.1, B1, [D(-47, 1.2)], cw);
  K.iw('x', -42.28, -35.8, -32.8, B1, [], cw);
  K.iw('z', 0, -51.8, -16.2, B1, [{ at: -34, w: 3.8, y0: 0, y1: 3.0 }, { at: -22, w: 4, y0: 0, y1: 3.0 }], cw);
  K.iw('x', -36, 0.1, 36, B1, [D(7, 1.6), { at: 22, w: 3.4, y0: 0, y1: 3.0 }, D(WELLS[1].door, 2.4)], cw);
  K.iw('x', -32, 0.1, 36, B1, [D(9, 1.6), D(27, 1.4)], cw);
  K.iw('z', 14, -51.8, -36.1, B1, [], cw);
  K.iw('z', 32.7, -51.8, -36.1, B1, [D(-47, 1.2)], cw);
  K.iw('x', -42.28, 32.8, 35.8, B1, [], cw);
  K.iw('z', 18, -31.9, -16.2, B1, [], cw);
  // parking: columns, bays, cars
  for (const [cx, cz] of [[-20, -28], [-10, -28], [-20, -44], [-10, -44]]) w.C(cx, B1, cz, 0.7, WH, 0.7, 'concrete');
  for (let x = -31; x < -1; x += 3) { w.B(x, B1 + 0.005, -51.6, x + 0.12, B1 + 0.01, -46.5, 'paint', { collide: false, color: '#c8c090' }); }
  for (let x = -22; x < -1; x += 3) { w.B(x, B1 + 0.005, -21.5, x + 0.12, B1 + 0.01, -16.4, 'paint', { collide: false, color: '#c8c090' }); }
  K.car(-29.5, B1, -49, 'z'); K.car(-23.5, B1, -49, 'z'); K.car(-14.5, B1, -49, 'z', 'van'); K.car(-5.5, B1, -49, 'z');
  K.car(-17.5, B1, -19, 'z'); K.car(-8.5, B1, -19, 'z', 'van');
  w.lootAt('jacket', -26.5, B1, -46.2, 0.4); w.lootAt('crate', -34.8, B1, -19.0, PI / 2); w.lootAt('toolbox', -1.2, B1, -50.9);
  w.lootAt('crate', -11.5, B1, -22.3, 0.1);
  for (const x of [-28, -16, -4]) for (const z of [-46, -24]) K.lamp(x, B1 + WH, z);
  K.lamp(-28, B1 + WH, -17.2, false, true);
  // generator room (power switch)
  w.C(4, B1, -45.5, 4, 2.2, 2.4, 'metal'); w.C(10, B1, -45.5, 4, 2.2, 2.4, 'metal');
  for (const gx of [4, 10]) { w.C(gx, B1 + 2.2, -45.5, 0.5, 1.4, 0.5, 'rust'); w.B(gx - 0.25, B1 + 3.2, -51.8, gx + 0.25, B1 + 3.5, -45.5, 'rust', { collide: false }); }
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 12), new THREE.MeshStandardMaterial({ color: '#7a3a2a', roughness: 0.6, metalness: 0.4 })); m.position.set(1 + (i % 3) * 0.7, B1 + 0.45, -38.2 - Math.floor(i / 3) * 0.7); m.castShadow = m.receiveShadow = true; w.objects.add(m); w.B(m.position.x - 0.3, B1, m.position.z - 0.3, m.position.x + 0.3, B1 + 0.9, m.position.z + 0.3, 'metal', { visible: false }); }
  w.lootAt('toolbox', 12.9, B1, -38.0, PI / 2); w.lootAt('toolbox', 0.9, B1, -50.6, PI / 2);
  rt.addPowerSwitch(7, B1, -51.8);
  K.lamp(7, B1 + WH, -41); K.lamp(7, B1 + WH, -49);
  // freight bay
  for (const [px, pz] of [[16.5, -50], [16.5, -47.8], [30, -50], [30, -47.6]]) { w.C(px, B1, pz, 1.2, 0.14, 1.2, 'wood'); w.C(px, B1 + 0.14, pz, 1.1, 1.0, 1.1, 'wood'); }
  w.lootAt('crate', 16.5, B1 + 1.14, -50); w.lootAt('weaponbox', 30.2, B1, -44.5); w.lootAt('military', 16.2, B1, -39.8, PI / 2);
  w.lootAt('crate', 30.6, B1, -38.6, 0.2);
  for (let i = 0; i < 3; i++) { w.B(15.5, B1 + i * 0.5, -43 - 0.6, 18, B1 + i * 0.5 + 0.12, -43 + 0.6, 'wood', { collide: i === 2 }); }
  w.B(15.5, B1, -43.6, 18, B1 + 1.12, -42.4, 'wood', { visible: false });
  K.lamp(23, B1 + WH, -48, true); K.lamp(23, B1 + WH, -40, true);
  // warning stripes at the tunnel mouth
  for (let i = 0; i < 6; i++) w.B(20.6 + i * 0.95, B1 + 0.005, -51.6, 21.1 + i * 0.95, B1 + 0.012, -50.6, 'paint', { collide: false, color: '#c8a020' });
  // pump room (east, behind the stairwell)
  w.C(34.3, B1, -49.5, 2, 1.4, 1.6, 'metal'); w.lootAt('toolbox', 34.3, B1, -44.2);
  // storage (from the parking via the roll-up opening)
  K.rack(1.2, -30.6, 6, B1, 2.6); K.rack(1.2, -17.4, 8, B1, 2.6);
  for (let x = 4; x <= 30; x += 8) K.lamp(x, B1 + WH, -34);
  w.lootAt('crate', 14.5, B1, -30.8); w.lootAt('medcase', 4.0, B1 + 1.15, -30.6); w.lootAt('crate', 15.8, B1, -17.6, 0.3);
  K.lamp(9, B1 + WH, -24);
  // boiler room
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 3.2, 20), M.tank);
  boiler.rotation.z = PI / 2; boiler.position.set(27, B1 + 1.7, -23); boiler.castShadow = boiler.receiveShadow = true; w.objects.add(boiler);
  w.B(24.6, B1, -24.4, 29.4, B1 + 3.2, -21.6, 'metal', { visible: false });
  w.B(20, B1 + 3.2, -23.15, 34, B1 + 3.5, -22.85, 'rust', { collide: false });
  w.lootAt('toolbox', 34.6, B1, -18.0, PI / 2);
  K.lamp(27, B1 + WH, -18, false, true);

  // =========================== 1F
  const F = L_1F;
  outer(F, {
    n: [WIN(-28), WIN(-22), WIN(-16), D(14.5, 1.4, 2.3), WIN(24), WIN(29)],
    s: [WIN(-33), WIN(-23), WIN(-17), WIN(-9), D(0, 3.2, 2.8), WIN(9), WIN(17), D(28, 4, 3.2), WIN(33)],
    w: [D(-34, 1.6, 2.3), WIN(-28), WIN(-20)],
    e: [D(-34, 1.6, 2.3), WIN(-28), WIN(-20)],
  });
  // corridor walls (server room front wall comes from addLockedRoom)
  K.iw('x', -36, -36, -10, F, [D(WELLS[0].door, 2.4), D(-20, 1.6)]);
  K.iw('x', -36, 10, 36, F, [D(20, 1.6), D(WELLS[1].door, 2.4)]);
  K.iw('x', -32, -36, 36, F, [D(-28, 1.4), D(-13, 1.4), { at: 0, w: 9, y0: 0, y1: 3.0 }, D(13, 2.4), D(28, 1.6)]);
  K.iw('z', -32.7, -51.8, -36.1, F, [D(-47, 1.2)]);
  K.iw('x', -42.28, -35.8, -32.8, F);
  K.iw('z', -10, -51.8, -36.1, F, [], { color: '#c9ccc4' });
  K.iw('z', 10, -51.8, -36.1, F, [], { color: '#c9ccc4' });
  K.iw('z', 32.7, -51.8, -36.1, F, [D(-47, 1.2)]);
  K.iw('x', -42.28, 32.8, 35.8, F);
  K.iw('z', -20, -31.9, -16.2, F, [D(-20, 1.2)]);
  K.iw('z', -6, -31.9, -16.2, F, [D(-22, 1.2)]);
  K.iw('z', 6, -31.9, -16.2, F, [{ at: -24, w: 3, y0: 0, y1: 2.6 }]);
  K.iw('z', 20, -31.9, -16.2, F);
  for (let x = -30; x <= 30; x += 6) K.lamp(x, F + WH, -34);
  // security office
  w.C(-31, F, -31.5, 4.4, 2.0, 0.6, 'paint', { color: '#4a5a4a' });   // lockers
  K.desk(-28, F, -20.2); K.desk(-25.6, F, -20.2);
  w.C(-26.8, F + 0.75, -19.9, 3.2, 0.5, 0.12, 'paint', { color: '#1d2022', collide: false });   // monitor wall
  w.lootAt('computer', -28.4, F + 0.75, -20.3); w.lootAt('weaponbox', -34.9, F, -26.0, PI / 2); w.lootAt('military', -35.0, F, -19.4, PI / 2);
  w.lootAt('jacket', -22.2, F, -30.4, 0.5); w.lootAt('filing', -24.0, F, -31.55);
  K.lamp(-28, F + WH, -24);
  // offices
  for (const [dx, dz] of [[-16, -28], [-10, -28], [-16, -21], [-10, -21]]) K.desk(dx, F, dz);
  w.lootAt('computer', -16.3, F + 0.75, -28.1); w.lootAt('computer', -10.3, F + 0.75, -21.1);
  w.lootAt('filing', -19.55, F, -24.5, PI / 2); w.lootAt('filing', -7.0, F, -31.55); w.lootAt('jacket', -8.2, F, -17.2, 1.2);
  K.lamp(-13, F + WH, -24);
  // lobby
  w.C(0, F, -26, 5, 1.05, 0.8, 'wood'); w.C(0, F + 1.05, -26, 5.2, 0.06, 1.0, 'paint', { color: '#2c2f30', collide: false });
  for (const px of [-4, 4]) w.C(px, F, -20, 0.6, WH, 0.6, 'concrete');
  w.C(-4.6, F, -17.6, 2.2, 0.45, 0.6, 'paint', { color: '#5a4a3a' }); w.C(4.6, F, -17.6, 2.2, 0.45, 0.6, 'paint', { color: '#5a4a3a' });
  w.lootAt('jacket', 1.2, F + 1.11, -26.1, 0.3); w.lootAt('filing', -1.8, F, -27.95, PI);
  K.lamp(0, F + WH, -24); K.lamp(0, F + WH, -19);
  // cafeteria
  for (const tx of [9.5, 13.5, 17]) for (const tz of [-27.5, -21]) { w.C(tx, F, tz, 2.0, 0.75, 1.0, 'wood'); }
  w.C(19.3, F, -24, 0.9, 1.0, 6, 'paint', { color: '#8a8f88' });
  w.lootAt('jacket', 13.5, F + 0.75, -21, 2.0); w.lootAt('crate', 8.2, F, -17.2); w.lootAt('crate', 18.8, F, -17.4, 0.4);
  K.lamp(13, F + WH, -24);
  // equipment storage
  K.rack(21, -30.6, 5.4, F, 2.6); K.rack(30.6, -30.6, 4.8, F, 2.6);
  w.lootAt('crate', 22.4, F, -18.0); w.lootAt('crate', 23.7, F, -18.2, 0.2); w.lootAt('toolbox', 23.5, F + 1.15, -30.6);
  w.lootAt('crate', 34.6, F, -20.0, PI / 2); w.lootAt('toolbox', 34.9, F, -26.5, PI / 2);
  K.lamp(28, F + WH, -24);
  // lab A (chemistry)
  K.bench(-26, F, -44, 6, 1.4, '#d4d6d0'); K.bench(-17, F, -44, 6, 1.4, '#d4d6d0'); K.bench(-21, F, -51.2, 14, 1.0, '#d4d6d0');
  w.C(-30.6, F, -51.1, 1.6, 2.4, 1.1, 'paint', { color: '#bfc3bc' });   // fume hood
  w.lootAt('medcase', -27.5, F + 0.91, -44); w.lootAt('medcase', -15.5, F + 0.91, -44.1); w.lootAt('computer', -18.0, F + 0.91, -51.3, PI);
  w.lootAt('toolbox', -15.2, F + 0.91, -51.2); w.lootAt('crate', -11.2, F, -37.4);
  K.lamp(-26, F + WH, -40); K.lamp(-17, F + WH, -40); K.lamp(-21, F + WH, -48);
  // lab B (biology)
  K.bench(16, F, -44, 6, 1.4, '#d4d6d0'); K.bench(25, F, -44, 6, 1.4, '#d4d6d0');
  for (const fx of [19.6, 20.8, 22.0]) w.C(fx, F, -51.25, 1.1, 2.0, 0.9, 'paint', { color: '#e4e6e0' });   // cold storage
  w.lootAt('medcase', 17.5, F + 0.91, -44); w.lootAt('computer', 26.0, F + 0.91, -44.2); w.lootAt('medcase', 31.9, F, -40.0, PI / 2);
  w.lootAt('crate', 11.2, F, -37.4);
  K.lamp(16, F + WH, -40); K.lamp(25, F + WH, -40); K.lamp(21, F + WH, -48);
  // storerooms north of the stairwells
  w.lootAt('crate', -34.3, F, -50.8); w.lootAt('toolbox', -35.3, F, -45.0, PI / 2);
  w.lootAt('crate', 34.3, F, -50.8); w.lootAt('military', 35.2, F, -45.4, PI / 2);
  // server room (locked, keycard) — racks + loot through doors.js
  addLockedRoom(w, {
    id: 'fac_server', name: 'サーバー室', key: 'kc_fac_srv',
    x0: -10, z0: -52, x1: 10, z1: -36, y0: F, h: WH, t: 0.2, walls: 's', roof: false, floor: false, mat: 'concrete',
    door: { side: 's', at: 0, w: 1.3, h: 2.2, color: '#3b4a5c' },
    loot: [
      { type: 'computer', table: 'lk_server', x: -0.4, z: -48.3 }, { type: 'computer', table: 'lk_server', x: 0.4, z: -44.8 },
      { type: 'computer', x: -5.5, y: F + 0.75, z: -38.0, rot: PI }, { type: 'computer', x: 5.5, y: F + 0.75, z: -38.0, rot: PI },
      { type: 'safe', table: 'lk_safe', x: 9.0, z: -51.2 }, { type: 'filing', x: -9.4, z: -50.6, rot: PI / 2 },
      { type: 'military', table: 'lk_military', x: -9.1, z: -38.6, rot: PI / 2 },
    ],
    props: (ww) => {
      for (const z of [-48, -44.5, -41]) for (const [a, b] of [[-8.5, -1.2], [1.2, 8.5]]) {
        ww.B(a, F, z - 0.5, b, F + 2.1, z + 0.5, 'paint', { color: '#26292c' });
        for (const y of [0.5, 1.0, 1.5]) ww.B(a + 0.1, F + y, z + 0.5, b - 0.1, F + y + 0.04, z + 0.515, 'led', { collide: false });
      }
      K.desk(-5, F, -38); K.desk(5, F, -38);
      for (const x of [-6, 0, 6]) K.lamp(x, F + WH, -46);
    },
  });

  // =========================== 2F
  const S2 = L_2F;
  outer(S2, {
    n: [WIN(-28), WIN(-22), WIN(-16), WIN(-5), WIN(5), WIN(16), WIN(22), WIN(28)],
    s: [WIN(-33), WIN(-27), WIN(-21), WIN(-15), WIN(-9), WIN(0, 4), WIN(9), WIN(17), WIN(24), WIN(31)],
    w: [WIN(-34, 1.6), WIN(-28), WIN(-20)],
    e: [WIN(-34, 1.6), WIN(-28), WIN(-20)],
  });
  K.iw('x', -36, -36, -32.6, S2, [D(WELLS[0].door, 2.4)]);
  K.iw('x', -36, -10, 36, S2, [D(0, 1.4), D(20, 1.6), D(WELLS[1].door, 2.4)]);
  K.iw('x', -32, -36, 36, S2, [D(-20, 1.4), D(-10, 1.4), D(0, 1.4), D(13, 1.4), D(28, 1.4)]);
  K.iw('z', -32.7, -51.8, -36.1, S2, [D(-47, 1.2)]);
  K.iw('x', -42.28, -35.8, -32.8, S2);
  K.iw('z', -10, -51.8, -36.1, S2);
  K.iw('z', 10, -51.8, -36.1, S2);
  K.iw('z', 32.7, -51.8, -36.1, S2, [D(-47, 1.2)]);
  K.iw('x', -42.28, 32.8, 35.8, S2);
  K.iw('z', -6, -31.9, -16.2, S2);
  K.iw('z', 6, -31.9, -16.2, S2);
  K.iw('z', 20, -31.9, -16.2, S2);
  for (let x = -30; x <= 30; x += 6) K.lamp(x, S2 + WH, -34);
  // archive (locked, key) — its storeroom behind the stairwell is only reachable from inside
  addLockedRoom(w, {
    id: 'fac_archive', name: '資料室', key: 'key_fac_arc',
    x0: -32.7, z0: -52, x1: -10, z1: -36, y0: S2, h: WH, t: 0.2, walls: 's', roof: false, floor: false, mat: 'concrete',
    door: { side: 's', at: -22, w: 1.2, h: 2.2, color: '#6a5a48' },
    loot: [
      { type: 'filing', x: -30.2, z: -51.45 }, { type: 'filing', x: -29.5, z: -51.45 }, { type: 'filing', table: 'lk_server', x: -14.2, z: -51.45 },
      { type: 'safe', table: 'lk_safe', x: -11.0, z: -51.2 }, { type: 'crate', table: 'lk_cache', x: -11.2, z: -37.6, rot: PI / 2 },
      { type: 'computer', x: -27.6, y: S2 + 0.75, z: -37.5, rot: PI },
    ],
    props: () => {
      K.rack(-31.5, -46, 7.5, S2, 2.6, 0.8, '#5a5e58'); K.rack(-19.5, -46, 7, S2, 2.6, 0.8, '#5a5e58');
      K.rack(-31.5, -41.6, 7.5, S2, 2.6, 0.8, '#5a5e58'); K.rack(-19.5, -41.6, 7, S2, 2.6, 0.8, '#5a5e58');
      K.desk(-28, S2, -37.5);
      K.lamp(-21, S2 + WH, -44); K.lamp(-28, S2 + WH, -44);
    },
  });
  // infirmary
  for (const bx of [13.5, 17.5, 21.5, 25.5]) { w.C(bx, S2, -50.4, 1.0, 0.6, 2.2, 'paint', { color: '#d8dad4' }); w.C(bx, S2 + 0.6, -51.1, 0.9, 0.12, 0.5, 'paint', { color: '#f0f0ea', collide: false }); }
  w.C(30.8, S2, -51.3, 2.4, 1.9, 0.6, 'paint', { color: '#e0e2dc' });
  w.lootAt('medcase', 12.0, S2, -38.4); w.lootAt('medcase', 30.8, S2 + 1.9, -51.3); w.lootAt('medcase', 17.5, S2 + 0.6, -49.8, 0.2);
  K.lamp(16, S2 + WH, -44); K.lamp(26, S2 + WH, -44);
  // storerooms 2F
  w.lootAt('filing', -35.4, S2, -48.0, PI / 2); w.lootAt('jacket', -34.0, S2, -51.0, 0.8);
  w.lootAt('military', 35.2, S2, -49.0, PI / 2);
  // open-plan office
  for (const dx of [-32, -27, -22, -17, -12]) for (const dz of [-27.5, -20.5]) K.desk(dx, S2, dz);
  w.lootAt('computer', -32.3, S2 + 0.75, -27.6); w.lootAt('computer', -22.3, S2 + 0.75, -20.6); w.lootAt('computer', -12.3, S2 + 0.75, -27.6);
  w.lootAt('jacket', -27.0, S2, -24.0, 1.1); w.lootAt('jacket', -17.0, S2, -18.0, 2.3); w.lootAt('filing', -35.45, S2, -24.0, PI / 2);
  K.lamp(-28, S2 + WH, -24); K.lamp(-16, S2 + WH, -24);
  // conference
  w.C(0, S2, -24, 7, 0.75, 2, 'wood');
  w.lootAt('computer', -3.0, S2 + 0.75, -24.2, PI / 2);
  w.C(0, S2 + 1.0, -16.45, 4, 2, 0.08, 'paint', { color: '#e8e8e2', collide: false });
  K.lamp(0, S2 + WH, -24);
  // dormitory room
  for (const by of [9, 12, 15, 18]) { w.C(by, S2, -17.6, 1.0, 0.5, 2.0, 'paint', { color: '#5a5f52' }); w.C(by, S2 + 1.4, -17.6, 1.0, 0.12, 2.0, 'paint', { color: '#5a5f52', collide: false }); }
  w.lootAt('jacket', 9.0, S2 + 0.5, -17.6, 0.4); w.lootAt('jacket', 15.0, S2 + 0.5, -17.0, 1.4); w.lootAt('jacket', 18.8, S2, -30.4, 0.2); w.lootAt('crate', 7.0, S2, -30.8);
  K.lamp(13, S2 + WH, -24);
  // comms room
  for (const rx of [22.5, 24]) w.C(rx, S2, -31.3, 1.2, 2.0, 0.9, 'paint', { color: '#2c3034' });
  K.desk(31, S2, -22); K.desk(31, S2, -27);
  w.lootAt('computer', 30.6, S2 + 0.75, -22.1); w.lootAt('computer', 30.6, S2 + 0.75, -27.1); w.lootAt('military', 34.9, S2, -18.5, PI / 2); w.lootAt('toolbox', 22.0, S2, -18.0);
  K.lamp(28, S2 + WH, -24);
  // director's office
  w.C(0, S2, -46, 2.8, 0.78, 1.2, 'wood'); w.C(-6, S2, -38.8, 3, 0.8, 1.0, 'tarp'); w.C(0, S2, -51.4, 6, 2.2, 0.5, 'wood');
  w.lootAt('safe', 9.0, S2, -51.2); w.lootAt('computer', -0.7, S2 + 0.78, -46.3); w.lootAt('filing', -9.4, S2, -46.0, PI / 2);
  w.lootAt('jacket', 6.5, S2, -38.2, 0.6);
  K.lamp(0, S2 + WH, -44);

  // =========================== roof
  outer(L_RF, {}, 1.0);   // parapet
  for (const [ax, az, aw, ad] of [[-22, -46, 3, 2], [-14, -46, 3, 2], [20, -24, 2.4, 2.4], [26, -46, 3, 2]]) {
    w.C(ax, L_RF, az, aw, 1.6, ad, 'metal'); w.C(ax, L_RF + 1.6, az, aw * 0.7, 0.3, ad * 0.7, 'rust', { collide: false });
  }
  for (const [vx, vz] of [[-26, -24], [-10, -20], [12, -48], [28, -20]]) w.C(vx, L_RF, vz, 0.8, 1.1, 0.8, 'concreteDark');
  // helipad marking
  const pad = (a, b, c, d) => w.B(a, L_RF + 0.012, b, c, L_RF + 0.02, d, 'paint', { collide: false, color: '#d8c040' });
  pad(-5.5, -39.5, 5.5, -39.2); pad(-5.5, -28.8, 5.5, -28.5); pad(-5.5, -39.5, -5.2, -28.5); pad(5.2, -39.5, 5.5, -28.5);
  pad(-2.2, -36.5, -1.6, -31.5); pad(1.6, -36.5, 2.2, -31.5); pad(-1.6, -34.3, 1.6, -33.7);
  rt.addHeliRadio(7.5, L_RF, -29.2);
  w.lootAt('military', -8.5, L_RF, -23.0, 0.2); w.lootAt('toolbox', 14.2, L_RF, -46.5);
  // antenna mast on the roof (visual)
  w.C(30, L_RF, -26, 0.25, 7, 0.25, 'metal'); w.C(30, L_RF + 6.6, -26, 1.6, 0.08, 0.08, 'metal', { collide: false });
  rt.beaconAt(30, L_RF + 7.2, -26);
  // canopy over the main entrance
  w.B(-4, 3.0, -16.2, 4, 3.25, -13.6, 'concreteDark');
  for (const px of [-3.7, 3.7]) w.C(px, 0, -13.9, 0.25, 3.0, 0.25, 'metal');
  rt.signAt(0, 4.05, -15.8);
}

/** Straight flight of 9 steps (2.1 m) in lane centred on cx starting at zs, dir -1 = north / +1 = south. */
function flight(w, cx, zs, dir, yFrom, base, wd = 1.4) {
  const n = 9, sr = 2.1 / n, run = 0.32;
  for (let i = 0; i < n; i++) {
    const a = zs + dir * i * run, b = zs + dir * (i + 1) * run;
    w.B(cx - wd / 2, base, Math.min(a, b), cx + wd / 2, yFrom + (i + 1) * sr, Math.max(a, b), 'concrete');
  }
}

// ------------------------------------------------------------ freight tunnel (B1 → beyond the north fence)
function tunnel(w, K, M, rt) {
  const { x0, x1, z0, z1 } = TUN, L = L_B1;
  w.wall('z', x0, z0, z1, L, WH, 0.4, 'concreteDark');
  w.wall('z', x1, z0, z1, L, WH, 0.4, 'concreteDark');
  w.wall('x', z0, x0 - 0.2, x1 + 0.2, L, WH, 0.4, 'concreteDark');
  w.B(x0, -SLAB, z0, x1, 0, z1, 'concreteDark');   // lid (its top is flush with the yard)
  for (let z = z1 - 6; z > z0 + 2; z -= 8) K.lamp((x0 + x1) / 2, L + WH, z, true, z < -100 || Math.abs(z + 60) < 4);
  for (const r of [-0.72, 0.72]) w.B((x0 + x1) / 2 + r - 0.04, L, z0 + 0.5, (x0 + x1) / 2 + r + 0.04, L + 0.1, z1, 'rust', { collide: false });
  // stripes + signs at the shutter
  for (const x of [x0 + 0.2, x1 - 0.32]) for (let i = 0; i < 4; i++) w.B(x, L + 0.3 + i * 0.8, -61.4, x + 0.12, L + 0.6 + i * 0.8, -59.2, 'paint', { collide: false, color: i % 2 ? '#1a1a1a' : '#c8a020' });
  rt.addShutter((x0 + x1) / 2, L, -60.3, x1 - x0 - 0.4);
  // far end: exit hatch & ladder (visual), crates
  w.C(23, L, z0 + 0.6, 2.4, 2.4, 0.4, 'paint', { color: '#4a5650', collide: false });
  for (let y = 0.3; y < WH; y += 0.35) w.B(25.2, L + y, z0 + 0.3, 25.6, L + y + 0.05, z0 + 0.36, 'metal', { collide: false });
  w.lootAt('crate', 21.2, L, -100.5, 0.2); w.lootAt('jacket', 24.8, L, -84.0, 0.8);
  w.C(24.6, L, -76, 1.4, 1.1, 2.4, 'rust');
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

function perimeter(w, K) {
  const H = F_HALF;
  // north: concrete wall
  w.wall('x', -H, -H - 0.2, H + 0.2, 0, 3.4, 0.35, 'concreteDark');
  for (let a = -H; a <= H; a += 6) w.C(a, 0, -H, 0.5, 3.7, 0.5, 'concrete');
  // others: chain-link with the gate (south), a breach (east) and the drainage culvert (west)
  fenceLine(w, 'x', H, -H, H, [{ at: 0, w: 10.6 }]);
  fenceLine(w, 'z', H, -H, H, [{ at: -80, w: 2.6 }]);
  fenceLine(w, 'z', -H, -H, H, [{ at: 60, w: 2.6 }]);
  // torn fence leaf at the breach
  const leaf = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.6), MATS.fence);
  leaf.position.set(H + 0.6, 1.3, -81.6); leaf.rotation.y = 0.9; leaf.rotation.z = 0.12; w.objects.add(leaf);
  // drainage culvert (west): concrete channel with a grate
  w.B(-H - 4, -0.2, 58.6, -H + 3, 0.6, 58.9, 'concrete'); w.B(-H - 4, -0.2, 61.1, -H + 3, 0.6, 61.4, 'concrete');
  w.B(-H - 4, 0.0, 58.9, -H + 3, 0.02, 61.1, 'paint', { collide: false, color: '#3a3c38' });
  // gate posts + sign bridge
  for (const px of [-5.6, 5.6]) w.C(px, 0, H, 0.6, 4.6, 0.6, 'concrete');
  w.B(-5.9, 4.6, H - 0.3, 5.9, 5.3, H + 0.3, 'concreteDark');
  // invisible blockers outside every opening (keep everyone in the zone)
  const block = (bx0, bz0, bx1, bz1) => w.B(bx0, 0, bz0, bx1, 4, bz1, 'concrete', { visible: false, noBullet: true });
  block(-6, H + 4.5, 6, H + 5); block(-6, H, -5.6, H + 5); block(5.6, H, 6, H + 5);
  block(H + 4.5, -82, H + 5, -78); block(H, -82, H + 5, -81.4); block(H, -78.6, H + 5, -78);
  block(-H - 5, 58, -H - 4.5, 62); block(-H - 5, 58.2, -H, 58.6); block(-H - 5, 61.4, -H, 61.8);
}

function towers(w) {
  const P = 5.2, hw = 1.8, run = Math.ceil(P / 0.24) * 0.32;
  const tower = (cx, cz, sx, loot) => {
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) w.C(cx + dx * 1.6, 0, cz + dz * 1.6, 0.25, P, 0.25, 'wood');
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
    // stairs along x up to the gap
    w.stairs(sx > 0 ? cx + hw + run : cx - hw - run, cz + 0.9, sx > 0 ? 'w' : 'e', 1.1, P);
    // searchlight (visual)
    w.C(cx, P, cz - hw + 0.5, 0.5, 1.3, 0.5, 'metal', { collide: false });
    w.C(cx, P + 1.3, cz - hw + 0.5, 0.6, 0.45, 0.7, 'paint', { color: '#2a2d2e', collide: false });
    if (loot) w.lootAt(loot, cx - sx * 0.8, P, cz - 0.4, PI / 2);
    w.pois.push({ x: cx + sx * (hw + run + 2), z: cz + 0.9 });
  };
  tower(-102, -102, 1, 'military');
  tower(102, -102, -1, null);
  tower(-102, 102, 1, 'weaponbox');
  tower(102, 102, -1, 'crate');
}

function gatehouse(w, K) {
  const cx = 9, cz = 102;
  w.shell(cx - 2.5, cz - 2.5, cx + 2.5, cz + 2.5, 0, 2.8, { mat: 'concrete', t: 0.2, roofMat: 'concreteDark', ops: { w: [D(cz + 1, 1.0, 2.1)], n: [WIN(cx, 2.4, 1.0, 2.0)], s: [WIN(cx, 2.4, 1.0, 2.0)] } });
  K.desk(cx + 1.2, 0, cz - 1.6);
  w.lootAt('jacket', cx + 1.6, 0, cz + 1.8, 0.4); w.lootAt('weaponbox', cx - 1.4, 0, cz - 1.9); w.lootAt('filing', cx + 2.0, 0, cz + 0.2, -PI / 2);
  // barrier arm + jersey barriers
  w.B(-5, 1.0, 106, 5, 1.12, 106.12, 'paint', { color: '#c03030', collide: false });
  w.C(-5.2, 0, 106, 0.4, 1.2, 0.4, 'paint', { color: '#c8c8c0' });
  for (const [bx, bz] of [[-9, 94], [-6, 90], [3, 88], [7, 94]]) w.C(bx, 0, bz, 2.2, 0.9, 0.7, 'concrete');
  w.vehicle(-11, 100, PI / 2, 'truck');
}

function vehicleHall(w, K) {
  const x0 = 44, x1 = 80, z0 = 12, z1 = 36, h = 7;
  const big = (at) => ({ at, w: 7, y0: 0, y1: 5.2 });
  w.shell(x0, z0, x1, z1, 0, h, {
    mat: 'metal', roofMat: 'metal', t: 0.3,
    ops: { s: [big(52), big(68), D(60, 1.3)], n: [WIN(50, 3, 4.6, 6.0), WIN(62, 3, 4.6, 6.0), WIN(74, 3, 4.6, 6.0), D(70, 1.3)], w: [D(24, 1.4), WIN(18, 3, 4.6, 6.0), WIN(30, 3, 4.6, 6.0)], e: [WIN(24, 4, 4.6, 6.0)] },
  });
  w.vehicle(52, 26, 0, 'truck'); w.vehicle(68, 25, 0, 'apc');
  // inspection bay + workbenches + tyres
  w.B(60, 0.03, 15, 64, 0.04, 22, 'paint', { collide: false, color: '#c8a020' });
  for (const bx of [55, 58]) { w.C(bx, 0, 13.2, 2.4, 0.9, 0.8, 'wood'); }
  w.lootAt('toolbox', 55.2, 0.9, 13.2); w.lootAt('toolbox', 58.4, 0.9, 13.3);
  for (let i = 0; i < 4; i++) w.C(78.6, i * 0.32, 14 + (i % 2) * 0.1, 0.9, 0.3, 0.9, 'paint', { color: '#1a1a1a' });
  w.B(78.1, 0, 13.5, 79.1, 1.28, 14.6, 'paint', { visible: false });
  K.rack(72, 13.0, 6, 0, 2.6);
  w.lootAt('crate', 73, 1.15, 13.0); w.lootAt('crate', 78.6, 0, 33.6, 0.3); w.lootAt('toolbox', 75.5, 0, 34.8);
  // office corner (NW)
  w.shell(44.3, 12.3, 50, 18, 0, 3, { mat: 'concrete', t: 0.15, roofMat: 'concreteDark', floor: false, ops: { e: [D(15.5, 1.0, 2.1)], s: [WIN(47, 2, 1.0, 2.0)] } });
  K.desk(46.5, 0, 13.2); w.lootAt('computer', 46.0, 0.75, 13.1); w.lootAt('filing', 49.3, 0, 17.55, PI);
  w.pois.push({ x: 60, z: 30 }, { x: 62, z: 18 });
}

function warehouse(w, K) {
  const x0 = -92, x1 = -64, z0 = -50, z1 = -28;
  w.shell(x0, z0, x1, z1, 0, 7, {
    mat: 'brick', roofMat: 'metal', t: 0.3,
    ops: { s: [{ at: -80, w: 6, y0: 0, y1: 5 }, D(-70, 1.3)], e: [D(-44, 1.3), WIN(-36, 3, 4.4, 5.8)], n: [WIN(-86, 3, 4.4, 5.8), WIN(-72, 3, 4.4, 5.8)], w: [WIN(-39, 3, 4.4, 5.8)] },
  });
  K.rack(-90, -46, 8, 0, 3.4); K.rack(-77, -46, 8, 0, 3.4); K.rack(-90, -40, 8, 0, 3.4); K.rack(-77, -40, 8, 0, 3.4);
  w.lootAt('crate', -88, 1.15, -46); w.lootAt('crate', -73, 1.15, -40); w.lootAt('weaponbox', -90.8, 0, -33, PI / 2);
  w.lootAt('crate', -66, 0, -48.6); w.lootAt('toolbox', -84.5, 1.15, -40);
  for (let i = 0; i < 6; i++) w.C(-70 + (i % 3) * 1.4, 0, -33 + Math.floor(i / 3) * 1.4, 1.2, 0.14 + (i % 2) * 0.7, 1.2, 'wood');
  w.vehicle(-80, -33, 0, 'forklift');
  w.pois.push({ x: -78, z: -36 }, { x: -80, z: -24 });
}

function containerYard(w) {
  const colors = ['#8a2d22', '#22508a', '#2f6b3a', '#b0641e', '#6b6b6b', '#7a2f5a', '#3a6b7a', '#9a8a3a'];
  const R = w.rnd;
  for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) {
    const x = -94 + col * 14 + (R() - 0.5) * 1.2, z = -8 + row * 11;
    if (R() < 0.12) continue;
    const len = R() < 0.55 ? 12.2 : 6.1, open = R() < 0.3;
    w.container(x, z, 'x', len, colors[Math.floor(R() * colors.length)], 0, open);
    if (open) w.lootAt(R() < 0.3 ? 'weaponbox' : 'crate', x - len / 2 + 1.0, 0.06, z, R() * 0.4);
    else if (R() < 0.5) w.container(x + (R() - 0.5) * 0.6, z, 'x', len > 7 && R() < 0.5 ? 6.1 : len, colors[Math.floor(R() * colors.length)], 2.6);
  }
  w.lootAt('crate', -101, 0, 6, 0.3);
}

function dormitory(w, K) {
  const x0 = -92, x1 = -68, z0 = -98, z1 = -86, h1 = 3.4, y2 = 3.7;
  w.shell(x0, z0, x1, z1, 0, h1, { mat: 'brick', roof: false, t: 0.3, ops: { s: [D(-74, 1.3), WIN(-88), WIN(-80)], n: [WIN(-88), WIN(-80), WIN(-72)], w: [WIN(-92)], e: [D(-90, 1.2)] } });
  w.wall('x', -91, x0, x1, 0, h1, 0.15, 'paint', [D(-88, 1.0), D(-80, 1.0), D(-72, 1.0)], IWC);
  w.wall('z', -84, z0, -91, 0, h1, 0.15, 'paint', [], IWC); w.wall('z', -76, z0, -91, 0, h1, 0.15, 'paint', [], IWC);
  w.B(x0 - 0.15, h1, z0 - 0.15, x1 + 0.15, y2, z1 + 0.15, 'concreteDark');
  w.shell(x0, z0, x1, z1, y2, 3.0, { mat: 'brick', floor: false, t: 0.3, roofMat: 'concreteDark', ops: { s: [D(-89, 1.2), WIN(-80), WIN(-72)], n: [WIN(-88), WIN(-80), WIN(-72)], e: [WIN(-92)], w: [WIN(-92)] } });
  w.wall('x', -91, x0, x1, y2, 3.0, 0.15, 'paint', [D(-88, 1.0), D(-80, 1.0), D(-72, 1.0)], IWC);
  w.wall('z', -84, z0, -91, y2, 3.0, 0.15, 'paint', [], IWC); w.wall('z', -76, z0, -91, y2, 3.0, 0.15, 'paint', [], IWC);
  // balcony + external stairs (east → west)
  w.B(x0, h1, z1, -84, y2, z1 + 1.6, 'concreteDark');
  w.B(x0, y2, z1 + 1.5, -84, y2 + 1.0, z1 + 1.6, 'paint', { color: '#5a5f55' });
  w.B(x0, y2, z1, x0 + 0.1, y2 + 1.0, z1 + 1.6, 'paint', { color: '#5a5f55' });
  w.stairs(-84 + Math.ceil(y2 / 0.24) * 0.32, z1 + 0.8, 'w', 1.2, y2);
  // beds, lockers, loot
  for (const [bx, y] of [[-90, 0], [-82, 0], [-74, 0], [-90, y2], [-82, y2], [-74, y2]]) { w.C(bx, y, -96.6, 2.0, 0.5, 1.0, 'paint', { color: '#5a5f52' }); w.C(bx + 2.6, y, -97.4, 1.0, 1.9, 0.6, 'paint', { color: '#4a5560' }); }
  w.lootAt('jacket', -90, 0.5, -96.6, 0.3); w.lootAt('jacket', -74, 0.5, -96.6, 1.0); w.lootAt('medcase', -86.5, 0, -92.0);
  w.lootAt('jacket', -82, y2 + 0.5, -96.6, 0.6); w.lootAt('filing', -69, y2, -96.8); w.lootAt('safe', -77.0, y2, -97.2);
  w.lootAt('crate', -90.6, 0, -88.0); w.lootAt('jacket', -70, y2, -88.2, 2.0);
}

function substation(w, K, M) {
  const x0 = 66, x1 = 96, z0 = -66, z1 = -38;
  fenceLine(w, 'x', z0, x0, x1); fenceLine(w, 'x', z1, x0, x1);
  fenceLine(w, 'z', x0, z0, z1, [{ at: -52, w: 4 }]); fenceLine(w, 'z', x1, z0, z1);
  for (const tx of [74, 82, 90]) {
    w.C(tx, 0, -60, 3, 2.6, 2.4, 'paint', { color: '#6a706a' });
    for (let f = -1.2; f <= 1.2; f += 0.4) w.C(tx + f, 0.2, -58.65, 0.08, 2.0, 0.3, 'paint', { color: '#5a605a', collide: false });
    for (const ix of [-0.8, 0, 0.8]) w.C(tx + ix, 2.6, -60, 0.18, 1.0, 0.18, 'paint', { color: '#8a5a3a', collide: false });
  }
  w.shell(84, -48, 94, -41, 0, 3, { mat: 'concrete', t: 0.25, roofMat: 'concreteDark', ops: { w: [D(-44.5, 1.1, 2.2)], s: [WIN(89, 2, 1.0, 2.0)] } });
  K.desk(91.5, 0, -47); w.lootAt('computer', 91.0, 0.75, -47.1); w.lootAt('filing', 93.4, 0, -44.5, -PI / 2); w.lootAt('toolbox', 85.2, 0, -47.3);
  // water tower
  const tx = 56, tz = -88;
  for (const [dx, dz] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) w.C(tx + dx, 0, tz + dz, 0.4, 14, 0.4, 'metal');
  for (const y of [4, 9]) { w.B(tx - 2.4, y, tz - 2.45, tx + 2.4, y + 0.15, tz - 2.35, 'metal', { collide: false }); w.B(tx - 2.4, y, tz + 2.35, tx + 2.4, y + 0.15, tz + 2.45, 'metal', { collide: false }); }
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 5, 24), M.tank);
  tank.position.set(tx, 16.5, tz); tank.castShadow = true; w.objects.add(tank);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(4.3, 1.4, 24), M.tank); cap.position.set(tx, 19.7, tz); w.objects.add(cap);
  w.B(tx - 3, 14, tz - 3, tx + 3, 19, tz + 3, 'metal', { visible: false });
}

function quarantineCamp(w) {
  const cx = -74, cz = 74;
  const bag = (a, b, c, d) => w.B(a, 0, b, c, 1.15, d, 'sandbag', { uvs: 0.5 });
  bag(cx - 18, cz - 18, cx - 3, cz - 17); bag(cx + 3, cz - 18, cx + 18, cz - 17); bag(cx - 18, cz + 17, cx + 18, cz + 18);
  bag(cx - 18, cz - 18, cx - 17, cz + 18); bag(cx + 17, cz - 18, cx + 18, cz - 3); bag(cx + 17, cz + 3, cx + 18, cz + 18);
  const tent = (x, z, tw, td) => {
    w.shell(x - tw / 2, z - td / 2, x + tw / 2, z + td / 2, 0, 2.5, { mat: 'tarp', roofMat: 'tarp', t: 0.06, ops: { s: [{ at: x, w: 1.6, y0: 0, y1: 2.0 }] }, floor: false, roofT: 0.08 });
    w.B(x - tw / 2 - 0.2, 2.58, z - 0.2, x + tw / 2 + 0.2, 3.1, z + 0.2, 'tarp');
  };
  tent(cx - 9, cz - 9, 7, 5); tent(cx + 8, cz - 9, 7, 5); tent(cx - 9, cz + 8, 7, 5); tent(cx + 8, cz + 8, 7, 5);
  w.lootAt('medcase', cx - 11, 0, cz - 10.6); w.lootAt('medcase', cx - 7, 0, cz - 10.8); w.lootAt('military', cx + 8, 0, cz - 10.6);
  w.lootAt('medcase', cx - 9, 0, cz + 6.7); w.lootAt('military', cx + 9.5, 0, cz + 6.8, 0.2); w.lootAt('weaponbox', cx + 6.2, 0, cz + 7.0, 0.1);
  for (const [bx, bz] of [[cx - 1, cz], [cx + 1.5, cz + 0.6]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 12), new THREE.MeshStandardMaterial({ color: '#c8a020', roughness: 0.6, metalness: 0.3 })); m.position.set(bx, 0.45, bz); m.castShadow = true; w.objects.add(m); w.B(bx - 0.3, 0, bz - 0.3, bx + 0.3, 0.9, bz + 0.3, 'metal', { visible: false }); }
  w.container(cx + 24, cz + 10, 'z', 12.2, '#d8d8d0', 0, true);
  w.lootAt('medcase', cx + 24, 0.06, cz + 5.5);
  w.vehicle(cx + 26, cz - 8, 0, 'truck');
}

function northYard(w, K, M) {
  for (const [x, z, r, h] of [[-30, -84, 5, 8], [-14, -86, 4, 7]]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 28), M.tank);
    m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true; w.objects.add(m);
    const top = new THREE.Mesh(new THREE.ConeGeometry(r * 1.02, 1.0, 28), M.tank); top.position.set(x, h + 0.5, z); w.objects.add(top);
    const s = r * 0.86;
    w.B(x - s, 0, z - s * 0.5, x + s, h, z + s * 0.5, 'metal', { visible: false });
    w.B(x - s * 0.5, 0, z - s, x + s * 0.5, h, z + s, 'metal', { visible: false });
  }
  // pipe rack
  for (let x = -40; x <= 10; x += 6) w.C(x, 0, -74, 0.3, 3.2, 0.3, 'rust');
  w.B(-40, 3.2, -74.4, 10, 3.5, -73.6, 'rust', { collide: false });
  for (const dz of [-0.25, 0.25]) w.B(-40, 3.5, -74 + dz - 0.12, 10, 3.74, -74 + dz + 0.12, 'metal', { collide: false });
  // ventilation shaft above the tunnel
  w.C(23, 0, -86, 3, 2.4, 3, 'concrete'); w.C(23, 2.4, -86, 2.6, 0.12, 2.6, 'rust', { collide: false });
  w.C(23, 0, -98, 2, 1.6, 2, 'concrete');
  // generator trailer, containers
  w.C(0, 0, -80, 2.4, 2.2, 5, 'paint', { color: '#4a5a3a' });
  w.lootAt('toolbox', 1.8, 0, -77.0, PI / 2);
  w.container(30, -92, 'z', 12.2, '#22508a', 0, false); w.container(30, -92, 'z', 6.1, '#8a2d22', 2.6, false);
  w.container(30, -76, 'z', 6.1, '#2f6b3a', 0, true); w.lootAt('crate', 30, 0.06, -74.5, 0.2);
  w.lootAt('crate', -21, 0, -78.5, 0.4);
}

function southYard(w, K, M) {
  // parking lot cars
  for (const [x, z, a] of [[-56.5, 1, 'z'], [-50.5, 1.5, 'z'], [-41.5, 1, 'z'], [-53.5, -8, 'z'], [-44, -9, 'x']]) K.car(x, 0, z, a, w.rnd() < 0.2 ? 'van' : 'car');
  w.lootAt('jacket', -48, 0, -5.5, 1.2);
  // retaining walls along the ramp
  for (const x of [RAMP.x0, RAMP.x1]) w.B(x - 0.2, L_B1, RAMP.z0, x + 0.2, 0.95, RAMP.z1, 'concrete');
  w.B(RAMP.x0 - 0.2, 0.95, RAMP.z0, RAMP.x0 + 0.2, 1.05, RAMP.z1, 'paint', { color: '#c8a020', collide: false });
  w.B(RAMP.x1 - 0.2, 0.95, RAMP.z0, RAMP.x1 + 0.2, 1.05, RAMP.z1, 'paint', { color: '#c8a020', collide: false });
  // sheds
  const shed = (cx, cz, door, l1, l2) => {
    w.shell(cx - 3, cz - 2.5, cx + 3, cz + 2.5, 0, 2.8, { mat: 'metal', roofMat: 'rust', t: 0.15, ops: door });
    w.lootAt(l1, cx - 2.2, 0, cz - 1.7); if (l2) w.lootAt(l2, cx + 2.0, 0, cz - 1.6);
  };
  shed(24, 74, { s: [D(24, 1.2)] }, 'crate', 'toolbox');
  shed(-24, 80, { s: [D(-24, 1.2)] }, 'toolbox', 'jacket');
  // material yard SE
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) w.C(64 + i * 8, 0, 62 + j * 14, 6, 0.9 + ((i + j) % 2) * 0.6, 2.2, 'rust');
  for (const [sx, sz] of [[86, 66], [90, 72], [84, 90]]) {
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.2, 16), w.M.wood); sp.rotation.x = PI / 2; sp.position.set(sx, 1.1, sz); sp.castShadow = true; w.objects.add(sp);
    w.B(sx - 1.0, 0, sz - 0.6, sx + 1.0, 2.1, sz + 0.6, 'wood', { visible: false });
  }
  w.container(72, 94, 'x', 12.2, '#9a8a3a', 0, true); w.lootAt('crate', 67.5, 0.06, 94, 0.1);
  w.container(92, 84, 'z', 6.1, '#6b6b6b', 0, false);
  w.lootAt('toolbox', 66, 1.5, 76); w.lootAt('crate', 78.8, 0, 58.6, 0.2);
  // sandbag positions / barriers along the main road
  for (const [x, z] of [[-14, 58], [14, 66], [-10, 30], [12, 24]]) w.B(x - 2, 0, z - 0.5, x + 2, 1.1, z + 0.5, 'sandbag', { uvs: 0.5 });
  // crashed helicopter wreck (cover, visual)
  w.C(-30, 0, 40.0 + 14, 2.4, 2.0, 7, 'paint', { color: '#3c4436' });
  w.C(-30, 0.6, 48.5 + 14, 0.7, 0.8, 5, 'paint', { color: '#3c4436' });
  w.lootAt('military', -28.2, 0, 52.0, PI / 2);
}

function scatter(w, K) {
  const R = mulberry32(4242);
  const free = (x, z, r) => { for (const b of w.phys.near(x, z, r)) if (b.y1 > 0.1) return false; return true; };
  const roadish = (x, z) => (Math.abs(x) < 6 && z > -20) || (z > 38 && z < 50) || (x > -52 && x < -42) || (x > 32 && x < 42) || (z > -66 && z < -56);
  let placed = 0;
  for (let i = 0; i < 500 && placed < 70; i++) {
    const x = (R() * 2 - 1) * (F_HALF - 6), z = (R() * 2 - 1) * (F_HALF - 6);
    if (facilityHeight(x, z) !== 0 || inR({ x0: MB.x0 - 4, x1: MB.x1 + 4, z0: MB.z0 - 4, z1: MB.z1 + 4 }, x, z) || inR({ x0: -36, x1: -20, z0: -20, z1: 16 }, x, z)) continue;
    if (!free(x, z, 3.2) || (roadish(x, z) && R() < 0.7)) continue;
    const k = R();
    if (k < 0.3) { if (R() < 0.5) w.C(x, 0, z, 2.2, 0.85, 0.65, 'concrete'); else w.C(x, 0, z, 0.65, 0.85, 2.2, 'concrete'); }
    else if (k < 0.5) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 12), new THREE.MeshStandardMaterial({ color: ['#2a4a6a', '#6a2a2a', '#3a4a2a', '#555'][Math.floor(R() * 4)], roughness: 0.6, metalness: 0.4 }));
      m.position.set(x, 0.45, z); m.castShadow = m.receiveShadow = true; w.objects.add(m);
      w.B(x - 0.3, 0, z - 0.3, x + 0.3, 0.9, z + 0.3, 'metal', { visible: false });
    } else if (k < 0.66) {
      const n = 1 + Math.floor(R() * 4);
      for (let j = 0; j < n; j++) w.C(x, j * 0.15, z, 1.2, 0.14, 1.0, 'wood', { collide: j === n - 1 });
      if (n > 1) w.B(x - 0.6, 0, z - 0.5, x + 0.6, n * 0.15, z + 0.5, 'wood', { visible: false });
    } else if (k < 0.78) K.car(x, 0, z, R() < 0.5 ? 'x' : 'z', R() < 0.75 ? 'car' : 'van');
    else if (k < 0.9) { w.C(x, 0, z, 1.2, 1.2, 1.2, 'wood'); if (R() < 0.45) w.lootAt('crate', x + 0.95, 0, z); }
    else { w.B(x - 1.6, 0, z - 0.9, x + 1.6, 0.7, z + 0.9, 'concrete', { color: '#e6e9ec' }); }   // snow-covered slab
    placed++;
  }
}

function forest(w) {
  const R = mulberry32(99);
  const nz = createNoise2D(5151);
  const pts = [];
  for (let i = 0; i < 700; i++) {
    const a = R() * PI * 2, r = F_HALF + 8 + R() * 70;
    const x = Math.cos(a) * r * 1.25, z = Math.sin(a) * r * 1.25;
    const m = Math.max(Math.abs(x), Math.abs(z));
    if (m < F_HALF + 7) continue;
    const k = clamp((m - F_HALF - 5) / 12, 0, 1);
    pts.push([x, z, 0.8 + R() * 0.8, Math.max(-0.3, (m - F_HALF - 5) * 0.3 + nz(x * 0.03, z * 0.03) * 2.5 * k)]);
  }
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
    this.padBeacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color('#40ff70'), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    this.padBeacon.position.set(0, L_RF + 0.4, -34); this.padBeacon.scale.setScalar(2.5); this.padBeacon.visible = false;
    w.objects.add(this.padBeacon);
  }

  beaconAt(x, y, z) {
    const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ff3020', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    b.position.set(x, y, z); b.scale.setScalar(2.2); this.w.objects.add(b);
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
    ['燃料タンク', -22, -92], ['資材置場', 78, 80], ['駐車場', -48, -14],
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
