// ============================================================
// GREYZONE — 北方研究施設: how the place looks today (Blender models, room finishes, snow, ice and melt water).
//
// The layout, every collider and every random number still come from facility.js. This file only
//   dressKit()   shows its furniture, vehicles and drums as models instead of boxes (World.look / fit)
//   dressMap()   says what the rooms are (src/maps/interior.js), where the snow lies (src/ash.js) and where water stands (src/maps/damp.js)
// Off in 画質「低」 and on phones: then facility.js looks as it always did.
// ============================================================
import { motorPoolSnow, MOTOR_YARD } from './blanket-yards.js';
import { drifts } from './drifts.js';
import { pools } from './pools.js';
import { facilityWork, facilityMarks } from './facility-work.js';
import { honkanWork, honkanSnow, HONKAN } from './near-yards.js';
import { snowWork, snowYards, lessSnow } from './snow-yards.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { propBox, propNoise, PROP_UNIFORMS } from '../prop-models.js';
import { registerSurface } from '../surfaces.js';
import { weatherSurface } from '../surface-fx.js';
import { lightVolumeShader, fewLights } from '../light-volume.js';
import { smoothPath } from './traces.js';
import { canvasTexture } from '../utils.js';

const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Which side of a piece of furniture has room in front of it: quarter turns, long side along x (or z). */
function open(w, x, y, z, half, alongZ) {
  const D = alongZ ? [[1, 0, 1], [-1, 0, 3]] : [[0, 1, 0], [0, -1, 2]]; let best = 0, bd = -1;
  for (const [dx, dz, q] of D) { const h = w.phys.raycast(x + dx * (half + 0.06), y + 0.9, z + dz * (half + 0.06), dx, 0, dz, 6), d = h ? h.t ?? h.dist ?? h.d ?? 0 : 6; if (d > bd + 0.05) { bd = d; best = q; } }
  return best;
}

// containers that lie on a laboratory bench (facility.js, EXTRA_LOOT): glassware keeps clear of them
const ON_BENCH = [[-27.5, -44], [-15.5, -44.1], [-18, -51.3], [-15.2, -51.2], [-17.9, -44.35], [17.5, -44], [26, -44.2], [23.4, -43.6], [14.15, -44.35]];
export const onBench = (x, z, r) => ON_BENCH.some(([a, b]) => Math.abs(a - x) < r && Math.abs(b - z) < 0.6);

export function dressKit(w, K, Dr) {
  if (!w.props.on) return;
  const has = (n) => w.props.has(n), old = { ...K };
  /** place() a model so that it fills the box (cx, y, cz, wd, h, d). */
  const into = (place, n, q, x, y, z, wd, h, d, m = {}) => {
    const B = propBox(n), S = [B.max.x - B.min.x, B.max.y - B.min.y, B.max.z - B.min.z], lw = q & 1 ? d : wd, ld = q & 1 ? wd : d, k = m.rep ? Math.max(1, Math.round(lw / S[0])) : 1, a = q * PI / 2, pre = [-(B.min.x + B.max.x) / 2, -B.min.y, -(B.min.z + B.max.z) / 2];
    for (let i = 0; i < k; i++) { const t = ((i + 0.5) / k - 0.5) * lw; place(n, x + Math.cos(a) * t, y, z - Math.sin(a) * t, a, { ...m, s: [lw / k / S[0], m.keepH ? 1 : h / S[1], ld / S[2]], pre }); }
  };
  K.into = into;
  const swap = (key, name, add) => { K[key] = (...a) => (typeof name === 'function' ? has(name(...a)) : [].concat(name).every(has)) ? w.look(typeof name === 'function' ? name(...a) : name, () => old[key](...a), (place) => add(place, ...a)) : old[key](...a); };
  swap('desk', 'desk', (pl, x, y, z, rot = false, mon = 0) => into(pl, 'desk', rot ? (mon < 0 ? 3 : 1) : mon < 0 ? 2 : 0, x, y, z, rot ? 0.8 : 1.6, 0.75, rot ? 1.6 : 0.8));
  swap('chair', 'chair', (pl, x, y, z, yaw = 0, fallen = false) => { const h = w.hash(x, z); if (fallen) pl('chair', x, y + 0.24, z, h * 6.28, { rx: -PI / 2 + 0.08 }); else pl('chair', x, y, z, yaw + (h - 0.5) * 0.7); });
  swap('locker', 'locker', (pl, x, y, z, n, alongZ = false, color = '#4f5d52', h = 1.9) => into(pl, 'locker', open(w, x, y, z, 0.25, alongZ), x, y, z, alongZ ? 0.5 : n * 0.42, h, alongZ ? n * 0.42 : 0.5, { rep: true, tint: color }));
  swap('bench', () => (has('labbench') ? 'labbench' : 'counter'), (pl, x, y, z, wd, dp) => { const n = has('labbench') ? 'labbench' : 'counter'; if (n === 'labbench' && dp > 1.2) for (const s of [1, -1]) into(pl, n, s > 0 ? 0 : 2, x, y, z + s * dp / 4, wd, 0.91, dp / 2, { rep: true }); else into(pl, n, open(w, x, y, z, dp / 2, false), x, y, z, wd, 0.91, dp, { rep: true }); });
  swap('drum', (x, y, z, c, r = 0.3) => (r < 0.2 ? 'gascyl' : 'drum'), (pl, x, y, z, color = '#7a3a2a', r = 0.3, h = 0.9) => into(pl, r < 0.2 ? 'gascyl' : 'drum', 0, x, y, z, r * 2, h, r * 2, { tint: color }));
  const LOADS = ['load_boxes', 'load_mix', 'load_sacks', 'load_wrap', 'load_wrap_b'];
  swap('pallet', 'pallet', (pl, x, y, z, load = 1) => { const h = w.hash(x, z); into(pl, 'pallet', h < 0.5 ? 0 : 1, x, y, z, 1.2, 0.14, 1.2); if (load > 0) into(pl, LOADS[Math.floor(h * 4.99)], h * 7 % 1 < 0.5 ? 0 : 2, x, y + 0.14, z, 1.1, load, 1.1); });
  swap('car', (x, y, z, a, kind = 'car', color) => (color === '#24272a' ? 'car_wreck' : kind === 'van' ? 'van' : w.hash(x, z) < 0.22 ? 'pickup' : 'car'), (pl, x, y, z, along = 'z', kind = 'car', color = null) => {
    const h = w.hash(x, z), n = color === '#24272a' ? 'car_wreck' : kind === 'van' ? 'van' : h < 0.22 ? 'pickup' : 'car', t = ['#8b9096', '#6a5a4a', '#46586a', '#9a9a92', '#6a3a34', '#d8d8d2', '#48564a'];
    pl(n, x, y, z, (along === 'z' ? 0 : PI / 2) + (h * 13 % 1 < 0.5 ? PI : 0), { tint: n === 'car_wreck' ? null : kind === 'van' ? '#c8c8c0' : color || t[Math.floor(h * 91) % 7] }); });
  // shelving: uprights and boards of the model, loads from the goods pack
  swap('rack', 'shelf', (pl, x0, z, len, y, h = 2.6, depth = 1.0, color = '#2f5a8a') => { const n = Math.max(1, Math.round(len / 1.3)), q = open(w, x0 + len / 2, y, z, depth / 2, false); for (let i = 0; i < n; i++) into(pl, 'shelf', q, x0 + (i + 0.5) * len / n, y, z, len / n, h, depth, { tint: color }); });
  swap('flood', 'mast', (pl, x, z, h = 7, dx = 0, dz = 1) => pl('mast', x, -0.09, z, Math.atan2(dx, dz), { s: [0.9, h / 9, 0.9] }));
  swap('labware', ['labset_a', 'labset_b'], (pl, x, y, z, wd, dp) => { const rows = dp > 1.2 ? [-0.40, 0.40] : [0.08], n = Math.floor(wd / 1.5); for (const dz of rows) for (let i = 0; i < n; i++) { const px = x + (i + 0.5 - n / 2) * wd / n + (w.hash(x + i, z + dz) - 0.5) * 0.3, h = w.hash(px, z + dz); if (h < 0.8 && !onBench(px, z + dz, 0.85)) pl(h < 0.42 ? 'labset_a' : 'labset_b', px, y - 0.006, z + dz, (dz < 0 ? PI : 0) + (h * 9 % 1 - 0.5) * 0.3); } });
  // dead tubes give way to the lamps of the rooms (src/indoor-lights.js); the red emergency lamps stay
  K.lamp = (x, y, z, alongZ, red) => { if (red || y > 5 || !roomAt(x, y - 1, z)) old.lamp(x, y, z, alongZ, red); };
  K.light = (x, z, L, h) => { if (!roomAt(x, L + 1, z)) old.light(x, z, L, h); };
  K.floor = (x0, z0, x1, z1, L, mat, uvs) => { if (!roomAt((x0 + x1) / 2, L + 1, (z0 + z1) / 2)) old.floor(x0, z0, x1, z1, L, mat, uvs); };
}

// ------------------------------------------------------------ rooms of the research building: [x0, z0, x1, z1, style, dead share of the lamps]
const WH = 3.8, R1 = [
  [-35.9, -35.9, -17.1, -32.1, 'ward', 0.5], [-16.9, -35.9, 16.9, -32.1, 'ward', 0.4], [17.1, -35.9, 35.9, -32.1, 'ward', 0.6],
  [-35.8, -31.9, -20.1, -16.2, 'guard', 0.4], [-19.9, -31.9, -6.1, -16.2, 'office', 0.5], [-5.9, -31.9, 5.9, -16.2, 'foyer', 0.3], [6.1, -31.9, 19.9, -16.2, 'canteen', 0.5], [20.1, -31.9, 35.8, -16.2, 'stock', 0.4],
  [-32.6, -51.8, -10.1, -36.1, 'lab', 0.5], [10.1, -51.8, 32.6, -36.1, 'lab', 0.45], [-9.9, -51.8, 9.9, -36.1, 'server', 0.3], [-35.8, -51.8, -32.8, -42.4, 'stock'], [32.8, -51.8, 35.8, -42.4, 'stock'],
], R2 = [
  [-35.9, -35.9, -17.1, -32.1, 'ward', 0.6], [-16.9, -35.9, 16.9, -32.1, 'ward', 0.4], [17.1, -35.9, 35.9, -32.1, 'ward', 0.5],
  [-35.8, -31.9, -6.1, -16.2, 'open', 0.5], [-5.9, -31.9, 5.9, -16.2, 'meeting', 0.4], [6.1, -31.9, 19.9, -16.2, 'bunk', 0.5], [20.1, -31.9, 35.8, -16.2, 'relay', 0.4],
  [-32.6, -51.8, -10.1, -36.1, 'files', 0.4], [10.1, -51.8, 32.6, -36.1, 'clinic', 0.45], [-9.9, -51.8, 9.9, -36.1, 'chief', 0.3], [-35.8, -51.8, -32.8, -42.4, 'stock'], [32.8, -51.8, 35.8, -42.4, 'stock'],
], RB = [
  [-35.8, -51.8, -0.1, -16.2, 'carpark', 0.55], [0.1, -51.8, 13.9, -36.1, 'plant', 0.3], [14.1, -51.8, 32.6, -36.1, 'plant', 0.4], [0.1, -31.9, 17.9, -16.2, 'cellar', 0.4], [18.1, -31.9, 35.8, -16.2, 'plant', 0.4], [0.1, -35.9, 35.9, -32.1, 'cellar', 0.5],
];
const ROOMS = [...R1.map((r) => [0, ...r]), ...R2.map((r) => [4.2, ...r]), ...RB.map((r) => [-4.2, ...r])];
const roomAt = (x, y, z) => ROOMS.find(([L, x0, z0, x1, z1]) => y > L && y < L + 4 && x > x0 && x < x1 && z > z0 && z < z1);

/** After the building stands: rooms, snow, water, air. ROADS: the paved strips of facility.js. */
export function dressMap(w, K, Dr, M, ROADS, tint, holes, rectMinus) {
  if (!w.props.on) return;
  (w.rooms ||= []).push(...ROOMS.map(([y0, x0, z0, x1, z1, style, dead]) => ({ x0, z0, x1, z1, y0, h: WH, style, dead: dead ? dead * 0.55 : dead, base: 0.012, sheet: y0 < 0 ? null : rectMinus({ x0, z0, x1, z1 }, holes[y0]).map((q) => [q.x0, q.z0, q.x1, q.z1]) })));
  // ---- snow: deep in the lee of things, blown thin where the wind has a run, ploughed and driven on the roads, trodden where people went
  const path = (p, wd, k) => ({ pts: smoothPath(p), w: wd, k });
  w.ash = { snow: true, color: [0.52, 0.555, 0.61], dust: [0.215, 0.205, 0.188], base: 0.62, tops: 0.95, roofs: [[20, -114, 26, -52, -0.4]], at: (x, z) => (tint(x, z) - 0.62) * 0.55 - (x > MOTOR_YARD[0] && x < MOTOR_YARD[2] && z > 36 && z < MOTOR_YARD[3] ? 0.42 * Math.min(1, Math.min(x - MOTOR_YARD[0], MOTOR_YARD[2] - x, MOTOR_YARD[3] - z) / 2.5) : 0) - (x > HONKAN[0] && x < HONKAN[2] && z > HONKAN[1] && z < HONKAN[3] ? 0.42 * Math.min(1, Math.min(x - HONKAN[0], HONKAN[2] - x, HONKAN[3] - z) / 2.5) : 0) - lessSnow(x, z), roads: ROADS.filter((r) => Math.min(r[2] - r[0], r[3] - r[1]) < 9),
    lanes: [path([[0, 112], [0, 60], [0, 20], [0, -14]], 1.8, 0.5), path([[-100, 44], [-40, 44], [40, 44], [100, 44]], 1.8, 0.5), path([[0, -12], [-20, -10], [-28, 4], [-28, 14]], 1.6, 0.6), path([[-74, 62], [-74, 74], [-68, 80]], 1.5, 0.6), path([[-80, -26], [-80, -34]], 1.8, 0.6), path([[52, 40], [52, 30]], 2.0, 0.7), path([[68, 40], [68, 30]], 2.0, 0.7), path([[28, -14], [28, -4], [38, 4]], 1.8, 0.6), path([[-70, -84], [-60, -70], [-47, -62]], 1.2, 0.5)] };
  // ---- melt water: the car park took it all (the pumps stopped), drips under the holes in the ceilings, a wet trail behind every outer door
  const B = -4.2 + 0.004, W = (x0, z0, x1, z1, k, o) => [x0, z0, x1, z1, k, { in: 1, ...o }];
  w.damp = { haze: 1.3, areas: [
    W(-35.8, -51.8, -0.1, -16.2, 0.66, { y: B, edge: [0.2, 0.2, 0.2, 3] }), W(0.1, -51.8, 13.9, -36.1, 0.42, { y: B }), W(14.1, -51.8, 32.6, -36.1, 0.56, { y: B }), W(0.1, -35.9, 35.9, -32.1, 0.5, { y: B, edge: 0.3 }), W(18.1, -31.9, 35.8, -16.2, 0.5, { y: B }), W(20.2, -100, 25.8, -52, 0.6, { y: B, edge: 0.3 }),
    W(-4.6, -21, 4.6, -16.2, 0.62, { y: 0.028 }), W(-30, -51.8, -19, -46, 0.62, { y: 0.028 }), W(-35.9, -35.8, -30, -32.2, 0.6, { y: 0.028 }), W(29, -35.8, 35.9, -32.2, 0.55, { y: 0.028 }), W(-12, -35.8, -3, -32.2, 0.5, { y: 0.028 }), W(12.5, -28, 19.5, -21, 0.52, { y: 0.028 }), W(23, -22, 33, -16.2, 0.55, { y: 0.028 }), W(20, -48, 28, -41, 0.44, { y: 0.028 }),
    W(-20, -35.8, -8, -32.2, 0.5, { y: 4.228 }), W(18, -50, 28, -44, 0.45, { y: 4.228 }), W(46, 26, 74, 36, 0.52, { y: 0.046 }), W(-84, -36, -72, -28, 0.5, { y: 0.046 })],
  rooms: [[-35.8, -4.2, -51.8, -0.1, -0.4, -16.2, -16, -2.3, -34], [14.1, -4.2, -51.8, 32.6, -0.4, -36.1], [-5.9, 0, -31.9, 5.9, 3.8, -16.2, 0, 1.8, -21], [-32.6, 0, -51.8, -10.1, 3.8, -36.1], [-16.9, 0, -35.9, 16.9, 3.8, -32.1], [44, 0, 12, 80, 7, 36, 61, 2, 30]] };
  facilityWork(w); honkanWork(w); snowWork(w);
  w.settle = () => { motorPoolSnow(w); honkanSnow(w); snowYards(w); facilityMarks(w); pools(w).done(); drifts(w, { kind: 'snow', h: [0.05, 0.36], wd: [0.6, 1.9], gaps: 0.34, rings: false }); };                                     // snow one can see the thickness of
  w.dampGround = false;                                                  // it is frozen outside
  w.skyOver = { night: { top: '#04070e', horizon: '#2c3b59', fog: '#192234', bg: '#192234', clearTop: '#050914', clearHorizon: '#304162', clearFog: '#1b263b', hemi: 0.80 } };
  w.sunOver = { day: { sunDir: [-0.62, 0.42, 0.66], skySun: [-0.62, 0.24, 0.66] }, dusk: { sunDir: [-0.90, 0.16, 0.40], skySun: [-0.90, 0.06, 0.40] } };
}

/** The open ground under the snow: frozen dirt and gravel (the snow itself is the layer of src/ash.js). */
let groundM = null;
export function dressGround(w, mat) {
  if (!w.props.on) return mat;
  if (groundM) return groundM; const g = groundM = new THREE.MeshStandardMaterial({ vertexColors: true, map: w.M.ground.map, roughness: 1 }); registerSurface(g, 'ground', { uvm: 8 }); weatherSurface(g, 'ground'); return g;
}

/** Snow heaped up in the open: the same snow as the layer on the ground, its rim frayed and thinning out to nothing. */
let heapM = null;
function heapMat(map) {
  if (heapM) return heapM; const m = heapM = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); m.name = 'snowheap';
  m.onBeforeCompile = (sh) => { lightVolumeShader(sh); fewLights(sh); propNoise(); sh.uniforms.uPropNoise = PROP_UNIFORMS.uPropNoise;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vHr; varying vec3 vHp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vHr = position.xz; vHp = ( modelMatrix * instanceMatrix * vec4( position, 1.0 ) ).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vHr; varying vec3 vHp; uniform sampler2D uPropNoise;').replace('#include <color_fragment>', `
      vec3 hA = texture2D( uPropNoise, vHp.xz * 0.17 ).rgb, hB = texture2D( uPropNoise, vHp.xz * 1.31 + 0.4 ).rgb, hC = texture2D( uPropNoise, vHp.xz * 7.3 ).rgb;
      float hr = 1.0 - length( vHr ) + ( hA.r - 0.5 ) * 0.55 + ( hB.g - 0.5 ) * 0.34 + ( hC.g - 0.5 ) * 0.14; diffuseColor.a = smoothstep( 0.10, 0.46, hr ); if ( diffuseColor.a < 0.01 ) discard;
      diffuseColor.rgb = vec3( 0.66, 0.70, 0.76 ) * ( 0.80 + 0.34 * ( hC.r * 0.5 + hB.b * 0.5 ) ) * mix( vec3( 0.80, 0.79, 0.78 ), vec3( 1.0 ), smoothstep( 0.2, 0.75, hr ) );
      #ifdef USE_INSTANCING_COLOR
        diffuseColor.rgb = mix( vec3( 0.085, 0.082, 0.075 ), diffuseColor.rgb * vColor.rgb, smoothstep( 0.22, 0.50, hr ) ); diffuseColor.a *= mix( 0.65, 1.0, smoothstep( 0.2, 0.5, hr ) );      // blown in through a door: old, grey, a wet rim
      #endif`); };
  m.customProgramCacheKey = () => 'snowheap'; return m;
}

/** Drifts: soft heaps whose rim runs out into the ground, frayed where the snow is thin. list: [x, y, z, half width, height, half depth, turn] */
export function driftMesh(w, list, snowMap) {
  const R = 7, S = 26, P = [], I = [], prof = (r) => (1 - r * r) ** 2;
  P.push(0, 1, 0); for (let i = 1; i <= R; i++) for (let j = 0; j < S; j++) { const r = i / R, a = j / S * PI * 2, k = 1 + 0.10 * Math.sin(a * 3 + 1.3) + 0.06 * Math.sin(a * 5 + 0.4); P.push(Math.cos(a) * r * k, prof(r) * (1 + 0.12 * Math.sin(a * 2 + r * 4)), Math.sin(a) * r * k); }
  for (let j = 0; j < S; j++) I.push(0, 1 + (j + 1) % S, 1 + j); for (let i = 1; i < R; i++) for (let j = 0; j < S; j++) { const a = 1 + (i - 1) * S + j, b = 1 + (i - 1) * S + (j + 1) % S, c = a + S, d = b + S; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(P.filter((_, i) => i % 3 !== 1), 2));
  // in the open a drift is ground that happens to be higher (same layer of snow, no rim); what blew in through a door is a heap of old snow, grey and wet at the edge
  const col = (f) => { const c = []; for (let i = 0; i < P.length / 3; i++) c.push(...f(i ? Math.ceil(i / S) / R : 0)); return new THREE.Float32BufferAttribute(c, 3); };
  const out = [], inn = []; for (const d of list) (w.phys.raycast(d[0], d[1] + 1.2, d[2], 0, 1, 0, 30) ? inn : out).push(d);
  const gi = g.clone(); g.setAttribute('color', col(() => [1, 1, 1])); gi.setAttribute('color', col((r) => { const k = 0.62 - 0.30 * r * r; return [k * 0.96, k, k * 1.05]; }));
  const grp = new THREE.Group(), o = new THREE.Object3D();
  for (const [L, geo, m] of [[out, g, heapMat(snowMap)], [inn, gi, heapMat(snowMap)]]) {
    if (!L.length) continue; const im = new THREE.InstancedMesh(geo, m, L.length);
    L.forEach(([x, y, z, sx, h, sz, rot], i) => { o.position.set(x, y - 0.012, z); o.rotation.set(0, rot + (w.hash(x, z) < 0.5 ? PI : 0), 0); o.scale.set(sx * 1.12, h, sz * 1.12); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (L === inn) im.setColorAt(i, new THREE.Color(0.56, 0.57, 0.59)); });
    im.receiveShadow = true; im.castShadow = false; if (m.transparent) im.renderOrder = 0.6; grp.add(im);
  }
  return grp;
}

let tankM = null;
/** Welded storage tank with courses, stains, a caged ladder, a railing round the roof, manway and valves. (x, y, z) = middle of its foot. */
/** Shell of a welded storage tank, once round: five courses of plates with staggered joints, weld beads, each plate its own shade of old paint, rust that starts at the welds and runs down, tide lines of spilt fuel, the number. */
let roofM = null;
function tankSkin() {
  let s = 5; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647), W = 2048, H = 512, n = 7;
  return canvasTexture(0, (c) => {
    const pw = W / n, ch = H / 5; c.fillStyle = '#a6a79e'; c.fillRect(0, 0, W, H);
    for (let j = 0; j < 5; j++) for (let i = -1; i < n; i++) { const x = (i + (j % 2) * 0.5 + 0.1) * pw, v = R(); c.fillStyle = v < 0.5 ? `rgba(60,66,64,${0.05 + v * 0.16})` : `rgba(214,212,198,${(v - 0.5) * 0.28})`; c.fillRect(x, j * ch, pw, ch); if (i < 0) c.fillRect(x + W, j * ch, pw, ch); }
    for (let i = 0; i < 260; i++) { const x = R() * W, y = R() * H, r = 12 + R() * 60, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${R() < 0.6 ? '70,72,66' : '196,196,184'},${0.04 + R() * 0.07})`); g.addColorStop(1, 'rgba(120,120,110,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
    const run = (x, y, w0, l, a, col) => { const g = c.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.35, `rgba(${col},${a * 0.55})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x, y, w0, l); };
    for (let i = 0; i < 420; i++) run(R() * W, 0, 1 + R() * 5, 40 + R() * R() * 420, 0.05 + R() * 0.16, '52,50,44');                       // soot washed off the roof edge
    const bead = (x0, y0, x1, y1) => { c.strokeStyle = 'rgba(66,64,58,0.75)'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.strokeStyle = 'rgba(206,204,192,0.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0 + 1.6, y0 - 1.6); c.lineTo(x1 + 1.6, y1 - 1.6); c.stroke(); };
    for (let j = 1; j < 5; j++) { bead(0, j * ch, W, j * ch); for (let i = 0; i < 46; i++) { const x = R() * W, l = 8 + R() * R() * 120; c.fillStyle = `rgba(104,58,28,${0.25 + R() * 0.5})`; c.fillRect(x, j * ch - 2, 4 + R() * 22, 3 + R() * 2); run(x + 2, j * ch, 1.5 + R() * 5, l, 0.18 + R() * 0.4, '112,62,30'); } }
    for (let j = 0; j < 5; j++) for (let i = 0; i <= n; i++) { const x = ((i + (j % 2) * 0.5 + 0.1) * pw) % W; bead(x, j * ch, x, (j + 1) * ch); if (R() < 0.7) run(x - 2, (j + 0.2 + R() * 0.6) * ch, 4 + R() * 4, 30 + R() * 70, 0.3 + R() * 0.3, '112,62,30'); }
    for (let i = 0; i < 150; i++) { const x = R() * W, y = H - 4 - R() * R() * 90, r = 3 + R() * 13; c.fillStyle = `rgba(${R() < 0.6 ? '92,50,26' : '58,38,26'},${0.3 + R() * 0.45})`; c.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283, q = r * (0.5 + R() * 0.8); c[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q * 1.4, y + Math.sin(a) * q * 0.7); } c.fill(); }      // paint gone near the foot
    const g = c.createLinearGradient(0, H - 90, 0, H); g.addColorStop(0, 'rgba(58,50,40,0)'); g.addColorStop(1, 'rgba(52,44,34,0.75)'); c.fillStyle = g; c.fillRect(0, H - 90, W, 90);
  }, { w: W, h: H });
}

export function dressTank(w, Dr, x, y, z, r, h) {
  if (!w.props.on) return false;
  if (!tankM) { tankM = new THREE.MeshStandardMaterial({ map: tankSkin(), roughness: 0.5, metalness: 0.3 }); weatherSurface(tankM, 'prim'); roofM = new THREE.MeshStandardMaterial({ color: '#8f938e', map: w.M.paint.map, roughness: 0.6, metalness: 0.3 }); registerSurface(roofM, 'paint', { normal: 0.6 }); weatherSurface(roofM, 'prim'); }      // (round: no sheets, no run marks along world axes)
  const uv = (g, a, b) => { const t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * a, t.getY(i) * b); return g; }, add = (g, cy, mt) => { const m = new THREE.Mesh(g, mt); m.position.set(x, cy, z); m.castShadow = m.receiveShadow = true; w.objects.add(m); };
  add(uv(new THREE.CylinderGeometry(r, r, h, 64, 1, true), 1, 1), y + h / 2, tankM); add(uv(new THREE.ConeGeometry(r * 1.015, r * 0.16, 48), 6, 2), y + h + r * 0.08, roofM);
  const ring = (yy, rr, t, c) => Dr.cyl(x, yy, z, rr, t, c, 'y', 48); for (let k = 1; k < 5; k++) ring(y + k * h / 5, r + 0.006, 0.014, '#6f716a'); ring(y + h - 0.08, r + 0.05, 0.10, '#6d726c');
  const a0 = 0.62, P = (a, rr) => [x + Math.cos(a) * rr, z + Math.sin(a) * rr], bar = '#6b6f66', post = 20;      // railing
  for (let i = 0; i < post; i++) { const [px, pz] = P(i / post * 2 * PI, r - 0.08); Dr.cyl(px, y + h, pz, 0.022, 1.05, bar, 'y', 6); }
  const rail = (yy) => { for (let i = 0; i < 40; i++) { const [ax, az] = P(i / 40 * 2 * PI, r - 0.08), [bx, bz] = P((i + 1) / 40 * 2 * PI, r - 0.08), g = new THREE.CylinderGeometry(0.018, 0.018, Math.hypot(bx - ax, bz - az), 5); g.rotateX(PI / 2); g.rotateY(Math.atan2(bx - ax, bz - az)); g.translate((ax + bx) / 2, yy, (az + bz) / 2); rails.push(g); } }, rails = [];
  rail(y + h + 0.55); rail(y + h + 1.05);
  const [lx, lz] = P(a0, r + 0.16), tx = -Math.sin(a0) * 0.22, tz = Math.cos(a0) * 0.22, y0 = y ? y - 2 : 0.4;                    // ladder and its cage
  for (const s of [-1, 1]) Dr.cyl(lx + tx * s, y0, lz + tz * s, 0.022, y + h + 1.0 - y0, bar, 'y', 6);
  for (let yy = y0 + 0.2; yy < y + h; yy += 0.3) { const g = new THREE.CylinderGeometry(0.013, 0.013, 0.44, 5); g.rotateX(PI / 2); g.rotateY(-a0); g.translate(lx, yy, lz); rails.push(g); }
  for (let yy = Math.max(y0, y) + 2.4; yy < y + h + 0.9; yy += 0.9) { const g = new THREE.TorusGeometry(0.36, 0.014, 4, 14, PI); g.rotateX(PI / 2); g.rotateY(-a0 + PI / 2); g.translate(lx, yy, lz); rails.push(g); }
  const im = mergeGeometries(rails.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; })), mm = new THREE.Mesh(im, new THREE.MeshStandardMaterial({ color: bar, roughness: 0.6, metalness: 0.4 })); mm.castShadow = true; w.objects.add(mm);
  if (!y) { const f = 1.1, [mx, mz] = P(f, r - 0.05), o = new THREE.Object3D(); for (const [rr, t, c] of [[0.42, 0.22, '#868b83'], [0.50, 0.08, '#6d726c']]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, t, 24), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.3 })); m.rotation.set(PI / 2, 0, 0); o.rotation.y = 0; const h2 = new THREE.Group(); h2.position.set(mx + Math.cos(f) * (rr > 0.45 ? 0.16 : 0.05), 0.95, mz + Math.sin(f) * (rr > 0.45 ? 0.16 : 0.05)); h2.rotation.y = -f + PI / 2; h2.add(m); w.objects.add(h2); }
    const cx = mx + Math.cos(f) * 0.24, cz = mz + Math.sin(f) * 0.24, tx2 = -Math.sin(f), tz2 = Math.cos(f), nut = []; for (let i = 0; i < 20; i++) { const a = i / 20 * 2 * PI, g = new THREE.CylinderGeometry(0.018, 0.018, 0.07, 6); g.rotateX(PI / 2); g.rotateY(-f + PI / 2); g.translate(cx + tx2 * Math.cos(a) * 0.455, 0.95 + Math.sin(a) * 0.455, cz + tz2 * Math.cos(a) * 0.455); nut.push(g); }   // man door: bolts all round, a handle, the davit it swings on
    const arm = (p, q, rr) => { const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), g = new THREE.CylinderGeometry(rr, rr, a.distanceTo(b), 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); nut.push(g); }, at = (u, yy, o = 0) => [cx + tx2 * u + Math.cos(f) * o, yy, cz + tz2 * u + Math.sin(f) * o];
    arm(at(0.62, 0.55, -0.02), at(0.62, 1.62, -0.02), 0.028); arm(at(0.62, 1.60, -0.02), at(0, 1.60, 0.06), 0.028); arm(at(0, 1.60, 0.06), at(0, 1.10, 0.06), 0.014); arm(at(-0.14, 0.95, 0.09), at(0.14, 0.95, 0.09), 0.014); for (const u of [-0.14, 0.14]) arm(at(u, 0.95, 0.02), at(u, 0.95, 0.09), 0.012);
    const nm = new THREE.Mesh(mergeGeometries(nut), new THREE.MeshStandardMaterial({ color: '#4d504b', roughness: 0.55, metalness: 0.5 })); nm.castShadow = true; w.objects.add(nm); }
  return true;
}

/** Forest beyond the fence. pts: [x, z, scale, ground height] */
export function dressForest(w, pts) {
  const FIR = ['fir_a', 'fir_b', 'fir_c']; if (!FIR.every((n) => w.props.has(n))) return false;
  for (const [x, z, sc, gy] of pts) { const h = w.hash(x, z), n = h < 0.05 && w.props.has('snag') ? 'snag' : FIR[Math.floor(w.hash(z, x) * 3)], k = sc * (0.62 + 0.34 * w.hash(x, z, 3)), t = 0.60 + 0.35 * w.hash(x, z, 4), b = 0.9 + 0.25 * w.hash(x, z, 5); w.props.add(n, x, gy - 0.15, z, h * 6.283, { s: [k * b, k, k * b], tint: [t, t, t * 0.96], snow: 0.06 + 0.26 * w.hash(x, z, 8), far: 900, rx: (w.hash(x, z, 6) - 0.5) * 0.05, rz: (w.hash(x, z, 7) - 0.5) * 0.05 }); }
  return true;
}
