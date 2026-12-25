// ============================================================
// GREYZONE — 宇宙基地「灰ノ海」 / SPACE BASE — MARE CINERIS.
// An abandoned lunar base, 260 m square. See docs/map-space-design.md.
//  space.js          constants, keys, runtime (gravity, oxygen, airlocks, pressure, power, nav layers, extracts), map data
//  space-terrain.js  height profile, ground / rocks / tracks, sky
//  space-env.js      sun, ambient, "weather", static shadow
//  space-mat.js      textures, materials, shaders
//  space-kit.js      geometry builder, signs, lamps, light baking
//  space-base.js     the pressurised base        space-yard.js  everything outdoors
// ============================================================
import * as THREE from 'three';
import { footField, buildDrifts } from './space-drift.js';
import { SP_HALF, spaceHeight, buildTracks, buildGround, placeRocks, RockField, SpaceSky, ROADS, PADS, MINE, HILL, B1, TRENCH, CRATERS, WALKS, KEEP, B1Y, inR } from './space-terrain.js';
import { spaceMats, POOL, U } from './space-mat.js';
import { SpaceWx, roomProbes } from './space-env.js';
import { addWet } from '../fx/wet.js';
import { SpaceKit } from './space-kit.js';
import './space-sect.js';    // cross-sections of the rooms (adds methods to SpaceKit)
import './space-decor.js';   // pictures, bulkheads, sleeping capsules, luggage … (same)
import { SpaceRuntime } from './space-rt.js';
import { buildBase } from './space-base.js';
import { buildYard } from './space-yard.js';
import { furnish } from './space-rooms.js';
import { dress } from './space-dress.js';
import { loadModels } from './space-models.js';
import { buildPlay, O2_STATIONS } from './space-play.js';
import './space-events.js';   // 太陽フレア / 微小隕石群
import { lunarTables } from './space-game.js'; import { suitUp } from '../chars/suit.js';   // items, keycards, guard posts, boss 「月蝕」 (registered on import)
import { LOOT_TABLES } from '../items.js';

export { spaceHeight, SP_HALF };

const R4 = (x0, z0, x1, z1) => ({ x0, z0, x1, z1 });
/** Ground covered by buildings: no boulders, no pebbles. */
export const FOOT = [R4(-72, -3, 73, 3), R4(-55.3, -17.2, -20.8, 0), R4(-63, 0, -19, 19), R4(-30, 15, -20, 45), R4(-21.6, 28.6, 21.6, 68), R4(-3, -64, 3, -16), R4(-17, -59, 17, -33.5), R4(16, -51, 25, -45), R4(23.6, -67.2, 62.8, -33.6), R4(31, -79, 55.4, -66), R4(42, -35, 48, -16), R4(23.6, -18, 65, 18), R4(-2.8, 66, 2.8, 74), R4(63, -9, 87, 11.5), R4(52.4, 47.2, 73, 57.8), R4(36.6, 25, 54.4, 44.4), R4(27.8, 23.6, 38, 45.2)];
const HALL = { x0: -20.3, z0: 37.7, x1: 20.3, z1: 66.3 };

/** Dirt per zone: floor height, flood line above it, soot, leaks (src/fx/grime.js). The basement stood knee-deep in coolant and condensate. */
const GRIME = { hall: [-6, 0.62, 0.9, 0.8], life: [-6, 0.62, 0.8, 0.7], tunnel: [-6, 0.62, 1, 1] };
/** Water in the basement: the drain pumps stopped with the main power, then somebody got them going for a while. */
function wetFloors() {
  const y = -6 + 0.012, a = POOL.a + 0.33, S = { y, seed: 0.31, k: 0.94 };
  return [{ x0: -18, z0: 38, x1: 18, z1: 52 - a, edge: [0, 0, 0, 0], ...S }, { x0: -18, z0: 52 + a, x1: 18, z1: 66, edge: [0, 0, 0, 0], ...S }, { x0: -18, z0: 52 - a, x1: -a, z1: 52 + a, edge: [0, 0, 0, 0], ...S }, { x0: a, z0: 52 - a, x1: 18, z1: 52 + a, edge: [0, 0, 0, 0], ...S },
    { x0: -46, z0: 41, x1: -18, z1: 61, edge: [0.4, 0.4, 0, 0.4], ...S, k: 0.78 }, { x0: 18, z0: 50, x1: 47.7, z1: 55, edge: [0, 0.2, 2.5, 0.2], ...S, k: 1.10 }];
}

export function buildSpace(w) {
  const M = spaceMats(w.quality), low = w.quality?.pbr === false;
  w.half = SP_HALF; w.bloom = 0.2; w.mapView = MAP_VIEW; w.paneMaterial = () => { const m = M.glass.clone(); m.opacity = 0.7; return m; };   // no milky panes against a black sky
  const rt = new SpaceRuntime(w); w.rt = rt; rt.suitUp = suitUp;
  rt.lowPois = [[-14.5, 44.5], [9.5, 61.5], [12.5, 41.5], [-30.5, 50.5], [-40.5, 51.5], [-22.5, 46.5], [30.5, 53.7], [42.5, 51.5], [60.5, 52.5]].map(([x, z]) => ({ x, z }));
  const cut = (x, z) => inR(HALL, x, z) || inR(TRENCH, x, z);
  w._foot = footField(WALKS); buildGround(w, M, cut);
  const blocked = (x, z, s) => (s > 0.12 && KEEP.some((q) => Math.hypot(x - q[0], z - q[1]) < q[2] + s)) || ROADS.some(([hw, ...P]) => P.some((p, i) => { if (!i) return false; const [ax, az] = P[i - 1], dx = p[0] - ax, dz = p[1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t) < hw + s; })) || PADS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 2 + s) || FOOT.some((r) => inR(r, x, z, s + 0.6)) || x * x + z * z < (18.4 + s) ** 2 || Math.hypot(x, z - 97) < 15.2 + s || (Math.abs(z - 5) < 2.4 + s && x > 63);
  const rocks = placeRocks(w, blocked);
  w.rocks = new RockField(w, rocks, M, low); rt.blocked = blocked;
  buildTracks(w, M); w.wx = new SpaceWx(w, new SpaceSky(w));
  const K = new SpaceKit(w, M); K.low = low; w._kit = K; buildBase(w, K, rt); buildYard(w, K, rt); furnish(w, K, rt); buildPlay(w, K, rt); dress(w, K); rt.buildParts(K); w.drifts = buildDrifts(w, M, FOOT, [[0, 0, 24, 7.5], [0, 97, 21, 7.5, 13.98]]); const t0 = performance.now(), thin = (K.thin || []).filter((b) => b && !b.noBullet); for (const b of thin) b.noBullet = true; if (!low && globalThis.__spShade !== false) K.contact((w._feet || []).filter((f) => Math.abs(f.y) < 0.02 || Math.abs(f.y - B1Y) < 0.02 || f.y > 3)); w._feet = w._kit = null; K.bake(globalThis.__spOcc === false ? null : w.phys); K.bakeGround(w.objects, w.phys); K.occl = null; for (const b of thin) b.noBullet = false; const t1 = performance.now();   // (K.thin: boxes round open frames, which would throw solid shadows)
  K.finish(); w.kit = K; addWet(w, w.wet = wetFloors()); w.probes = roomProbes(w, K, low); w.drip = 0.35;
  { const HZ = { hall: 0.0068, life: 0.0058, tunnel: 0.0085 }, by = K.zones.map((Z, i) => K.lamps.filter((l) => l.zone === i && l.I > 0.9)); w.haze = (e, out) => { const z = rt.zone || 0, pw = U.uPow.value[z], k = (HZ[K.zones[z]?.id] || 0) * (0.45 + 0.55 * pw); if (!k) return 0; for (const l of by[z]) if (Math.abs(l.p[0] - e.x) + Math.abs(l.p[2] - e.z) < 34) { const q = l.em ? 1 - pw * 0.85 : pw; if (q > 0.03) out.push({ key: l, p: l.p, c: l.c, d: l.d, r: Math.min(9, l.r), I: l.I * q }); } return k; }; }
  K.zones.forEach((Z, i) => U.uGr.value[i].set(...(GRIME[Z.id] || [0, 0, 0.3, 0]))); loadModels(w, K, M).catch((e) => console.warn('[space] models', e)); if (K.missing) console.warn('[space] models missing:', [...K.missing].join(' '));
  console.info('[space] kit', K.stats, 'bake', K.baked, Math.round(t1 - t0), 'ms; finish', Math.round(performance.now() - t1), 'ms; parts', rt.parts, 'zones', K.zones.length);
  lunarTables(); for (const l of w.loot) if (!l.table && LOOT_TABLES['sp_' + l.type]) l.table = 'sp_' + l.type;   // ordinary contents + lunar goods
  w.playerSpawns = [{ name: '西の月面車ルート', x: -112, z: 16, yaw: -1.57 }, { name: '南の輸送路', x: -18, z: 118, yaw: 0 }];
  w.extracts = [{ name: '西の月面車ルート', x: -126, z: 20, r: 3.5 }, { name: '南の輸送路', x: -20, z: 126, r: 3.5 }, { name: '着陸パッド2 連絡艇', x: 4, z: -98, r: 4 }, { name: '救難信号点', x: 122, z: 104, r: 3.5 }].map((e) => ({ ...e, noLamp: true }));   // these places have lamps of their own
  w.pois.push({ x: 0, z: 0 }, { x: -90, z: 6 }, { x: 0, z: 78 });
}

export const MAP_VIEW = {
  title: 'SPACE BASE MARE CINERIS — TACTICAL MAP', underground: true, grid: { start: -130, step: 40, count: 7 },
  areas: [['中央ドーム', 0, -3], ['居住棟', -42, 0], ['管制棟', 0, -47], ['格納庫', 43, -52], ['研究棟', 41, -6], ['動力棟', 0, 50], ['マスドライバー', 92, 12], ['着陸場 1', -44, -92], ['着陸場 2', 4, -104], ['着陸場 3', 52, -98], ['通信アンテナの丘', HILL.x, HILL.z], ['墜落した輸送船', 98, -72], ['旧着陸地点', -104, 4], ['太陽光発電所', -82, 88], ['建設中のドーム', 0, 97], ['精製プラント', 43, 34], ['採掘クレーター', MINE.x, MINE.z]],
  roads: [],
  drawExtra(c, mv) {
    const X = (x) => mv.wx(x), Z = (z) => mv.wz(z), k = X(1) - X(0), ring = (x, z, r, fill, stroke, lw = 1) => { c.beginPath(); c.arc(X(x), Z(z), r * k, 0, Math.PI * 2); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } };
    c.save();
    for (const q of CRATERS) if (q.r > 2.2 && Math.abs(q.x) < 130 && Math.abs(q.z) < 130) ring(q.x, q.z, q.r, 'rgba(12,12,12,0.20)', 'rgba(205,200,188,0.20)');
    for (const f of [1, 0.78, 0.52]) ring(MINE.x, MINE.z, MINE.R * f, 'rgba(8,8,10,0.26)', 'rgba(205,200,188,0.30)'); for (const f of [1, 0.72, 0.42]) ring(HILL.x, HILL.z, HILL.R * f, 'rgba(190,186,172,0.10)', 'rgba(205,200,188,0.32)');
    c.lineJoin = c.lineCap = 'round'; for (const [hw, ...P] of ROADS) { c.strokeStyle = 'rgba(150,146,134,0.42)'; c.lineWidth = Math.max(1.5, hw * 2 * k * 0.8); c.beginPath(); P.forEach(([x, z], i) => (i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z)))); c.stroke(); }
    for (const p of PADS) { ring(p.x, p.z, p.r, 'rgba(44,44,44,0.9)', 'rgba(225,220,205,0.7)', 1.4); ring(p.x, p.z, p.r * 0.55, null, 'rgba(217,162,28,0.8)', 1.2); }
    ring(0, 0, 17, 'rgba(120,170,190,0.16)', 'rgba(170,214,228,0.8)', 1.6); ring(0, 97, 14, null, 'rgba(225,220,205,0.6)', 1.4);
    c.strokeStyle = 'rgba(120,190,235,0.85)'; c.lineWidth = 2; c.beginPath(); c.moveTo(X(66), Z(5)); c.lineTo(X(131), Z(5)); c.stroke();
    c.setLineDash([4, 3]); c.lineWidth = 1.3; c.strokeStyle = 'rgba(120,170,200,0.9)'; for (const r of B1) c.strokeRect(X(r.x0), Z(r.z0), X(r.x1) - X(r.x0), Z(r.z1) - Z(r.z0)); c.setLineDash([]);
    if (!mv.mini) { c.font = '600 11px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'; for (const [x, z, t] of O2_STATIONS.map(([a, b]) => [a, b, 'O₂'])) { c.fillStyle = '#2fb8a4'; c.beginPath(); c.arc(X(x), Z(z), 3.4, 0, Math.PI * 2); c.fill(); mv.label?.(c, t, X(x) + 6, Z(z) + 4, '#7fe6d6'); } mv.label?.(c, '地下 1階（破線）', X(-45), Z(64), '#8fb8d0'); }
    c.restore();
  },
};
