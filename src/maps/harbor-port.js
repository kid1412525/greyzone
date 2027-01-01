// ============================================================
// GREYZONE — 灰浦港: everything on land and on the tidal flat (called from harbor.js).
// Quay walls + ramps, roads, railway embankment + flooded underpass, fishing village, fishermen's
// co-op, warehouse No.1, cold store (locked freezer), container terminal, gantry cranes, fish
// market hall, harbour office, east fuel pier, boat yard, breakwater + lighthouse, the flats.
// Door rule: doors meant for bots are 2 m wide and centred on x.5 / z.5 (the 1 m nav grid).
// ============================================================
import { plasticStrips, coldStock } from './cold-front.js';
import { foamStacks, coldYard } from './close-work.js';
import { portModels, portStyle, sitModel, facade, townLights, into } from './town-models.js';
import * as THREE from 'three';
import { mulberry32 } from '../noise.js';
import { haloTexture } from '../utils.js';
import { addLockedRoom } from '../doors.js';
import { quayWork } from './quay-yards.js';
import { fishMarketWork, harborWork, tub, netHeap } from './harbor-work.js';
import { HB_HALF, DECK, WATER, MUD0, RAMPS, UNDER, basinH, harborHeight } from './harbor.js';

const PI = Math.PI, NC = { collide: false };
const CONT = ['#7a3b2e', '#2f5d7a', '#3d6b4a', '#b0892e', '#6a6d70', '#8a4a2a', '#2a4a5a', '#9a9a92', '#5a2f2f', '#3a5a6a'];
const PLASTER = ['#c9c2b0', '#b8b2a4', '#a9aaa0', '#c4b8a0', '#9fa39a', '#b5a894', '#8f9a9c', '#a89c8a'];
const ROOFS = ['#4a4f55', '#5a4a40', '#3f4a4a', '#55524a', '#6a4a3a', '#44484c'];

/** rect minus one hole → up to 4 rects */
const minus = (r, h) => {
  if (!h) return [r];
  const out = [];
  if (h.z0 > r.z0) out.push({ x0: r.x0, z0: r.z0, x1: r.x1, z1: h.z0 });
  if (h.z1 < r.z1) out.push({ x0: r.x0, z0: h.z1, x1: r.x1, z1: r.z1 });
  if (h.x0 > r.x0) out.push({ x0: r.x0, z0: h.z0, x1: h.x0, z1: h.z1 });
  if (h.x1 < r.x1) out.push({ x0: h.x1, z0: h.z0, x1: r.x1, z1: h.z1 });
  return out;
};

const LIT = [-90, -78, -12, 12, 60, 66, 98, 104, 20];      // x of the lamp posts that still have power (the others stand dark)

export function makeTools(w, K) {
  const T = {};
  /** Enterable box building: walls with door / window openings, floor, roof slab (optionally with a stair hole), gable. */
  T.bld = (d) => {
    const { x0, z0, x1, z1, y0 = 0, h = 3.2, mat = 'hb_wall', color = '#b9b3a4', t = 0.3, doors = {}, wins = {}, roof = 'flat', ridge = 'x', roofColor = '#59544c', rise = 1.6, floorMat = 'floor', lamps = true, slab = true, hole = null, slabMat = 'concreteDark', floor = true } = d;
    const ops = (s) => [...(doors[s] || []).map((p) => ({ at: p.at, w: p.w || 2, y0: 0, y1: p.h || 2.2 })), ...(wins[s] || []).map((p) => ({ at: p.at, w: p.w || 1.4, y0: p.y0 ?? 1.0, y1: p.y1 ?? 2.1 }))];
    const o = { color };
    w.wall('x', z0, x0 - t / 2, x1 + t / 2, y0, h, t, mat, ops('n'), o);
    w.wall('x', z1, x0 - t / 2, x1 + t / 2, y0, h, t, mat, ops('s'), o);
    w.wall('z', x0, z0 + t / 2, z1 - t / 2, y0, h, t, mat, ops('w'), o);
    w.wall('z', x1, z0 + t / 2, z1 - t / 2, y0, h, t, mat, ops('e'), o);
    if (floor) w.B(x0, y0 - 0.02, z0, x1, y0 + 0.04, z1, w.props.on && floorMat === 'floor' && mat === 'hb_corr' ? 'slab' : floorMat, { collide: y0 > 0.1 });
    if (slab) for (const q of minus({ x0: x0 - 0.3, z0: z0 - 0.3, x1: x1 + 0.3, z1: z1 + 0.3 }, hole)) w.B(q.x0, y0 + h, q.z0, q.x1, y0 + h + 0.25, q.z1, slabMat, { color: roofColor });
    if (roof === 'gable') K.gable(x0, z0, x1, z1, y0 + h + 0.25, rise, ridge, roofColor, color, 0.4, mat === 'hb_corr' ? 'corr' : 'wall');
    if (lamps && slab) (w.rooms ||= []).push({ x0, z0, x1, z1, y0, h, ...portStyle(d) });
  };
  /** Closed house (solid): tinted block, painted door / windows, gable roof. */
  T.house = (x0, z0, x1, z1, h, color, roofColor, ridge = 'x', front = 's') => {
    w.B(x0, 0, z0, x1, h, z1, 'hb_wall', { color });
    K.gable(x0, z0, x1, z1, h, 1.5, ridge, roofColor, color);
    const dark = '#22262a', fr = '#4a4038';
    const face = (side, a, y0, y1, wd, col) => {
      if (w.props.has('door')) { facade(w, K, side, side === 's' ? z1 : side === 'n' ? z0 : side === 'e' ? x1 : x0, a, y0, y1, wd); return; }
      const e = 0.03;
      if (side === 's') w.B(a - wd / 2, y0, z1, a + wd / 2, y1, z1 + e, 'paint', { collide: false, color: col });
      if (side === 'n') w.B(a - wd / 2, y0, z0 - e, a + wd / 2, y1, z0, 'paint', { collide: false, color: col });
      if (side === 'e') w.B(x1, y0, a - wd / 2, x1 + e, y1, a + wd / 2, 'paint', { collide: false, color: col });
      if (side === 'w') w.B(x0 - e, y0, a - wd / 2, x0, y1, a + wd / 2, 'paint', { collide: false, color: col });
    };
    const along = front === 's' || front === 'n' ? [x0, x1] : [z0, z1], L = along[1] - along[0];
    face(front, along[0] + L * 0.3, 0, 2.0, 1.0, fr);
    face(front, along[0] + L * 0.72, 1.0, 2.0, 1.5, dark);
    const back = { s: 'n', n: 's', e: 'w', w: 'e' }[front];
    face(back, along[0] + L * 0.5, 1.1, 2.0, 1.3, dark);
  };
  /** Stack of containers (n high). */
  T.stack = (x, z, along, len, n, seed = 0, y0 = 0) => { for (let i = 0; i < n; i++) w.container(x, z, along, len, CONT[(seed + i * 3) % CONT.length], y0 + i * 2.6); };
  /** Small crates as cover / climbing steps. */
  T.crate = (x, z, s = 1.2, h = s, y0 = 0, color = null) => w.C(x, y0, z, s, h, s, color ? 'paint' : 'wood', color ? { color, surface: 'wood' } : {});
  /** White fish boxes (visual, step-over) */
  T.fishbox = (x, z, n = 2, y0 = 0) => { for (let i = 0; i < n; i++) w.C(x, y0 + i * 0.26, z, 0.9, 0.25, 0.55, 'paint', { collide: false, color: i % 2 ? '#d9dcda' : '#c6ccd0' }); w.C(x, y0, z, 0.9, n * 0.26, 0.55, 'paint', { visible: false, noNav: true }); };
  /** Mooring bollard */
  T.bollard = (x, z, y = 0) => { K.cyl(x, y, z, 0.22, 0.5, '#2c2e30', { seg: 8 }); K.cyl(x, y + 0.5, z, 0.32, 0.14, '#2c2e30', { seg: 8 }); w.C(x, y, z, 0.5, 0.64, 0.5, 'metal', { visible: false, noNav: true }); };
  /** Lamp post with a glowing head (visual + thin collider) */
  T.lampPost = (x, z, h = 7, y = 0) => { K.cyl(x, y, z, 0.09, h, '#4a4d4f', { seg: 6 }); K.bar([x, y + h, z], [x + 1.2, y + h + 0.1, z], 0.08, '#4a4d4f'); if (!w.props.on) nightBox(w, x + 0.8, y + h - 0.06, z - 0.12, x + 1.3, y + h + 0.02, z + 0.12); else {
    K.rod([x, y, z], [x, y + 0.45, z], 0.15, 0.13, '#5a5e5c'); K.rod([x, y, z], [x, y + 0.03, z], 0.24, 0.24, '#4a4740'); w.B(x + 0.74, y + h + 0.02, z - 0.15, x + 1.36, y + h + 0.11, z + 0.15, 'paint', { collide: false, color: '#43484a' });
    if (LIT.includes(x)) townLights(w).head(x + 1.05, y + h - 0.06, z, 0.46, 0.22, 9, 19); else w.B(x + 0.82, y + h - 0.02, z - 0.11, x + 1.28, y + h + 0.02, z + 0.11, 'paint', { collide: false, color: '#8d8f86' }); }
    w.C(x, y, z, 0.2, h, 0.2, 'metal', { visible: false, noNav: true }); };
  /** Oil drum */
  T.drum = (x, z, color = '#3a5a6a', y = 0) => { K.cyl(x, y, z, 0.3, 0.9, color, { seg: 10 }); w.C(x, y, z, 0.56, 0.9, 0.56, 'metal', { visible: false }); };
  /** Rail (two bars on posts) along a straight line; collision = one thin box. */
  T.rail = (x0, z0, x1, z1, y, h = 1.05) => {
    const ax = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    for (const k of [h, h * 0.52]) K.bar([x0, y + k, z0], [x1, y + k, z1], 0.05, '#5a5e60');
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.6));
    for (let i = 0; i <= n; i++) { const t = i / n; K.bar([x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t], [x0 + (x1 - x0) * t, y + h, z0 + (z1 - z0) * t], 0.05, '#5a5e60'); }
    if (ax) w.B(Math.min(x0, x1), y, z0 - 0.04, Math.max(x0, x1), y + h, z0 + 0.04, 'metal', { visible: false, noBullet: true });
    else w.B(x0 - 0.04, y, Math.min(z0, z1), x0 + 0.04, y + h, Math.max(z0, z1), 'metal', { visible: false, noBullet: true });   // rails: a round passes, a body does not
  };
  /** Table / bench (waist-high box on legs). */
  T.table = (x, z, wd, dp, y = 0, h = 0.8, color = '#7a6a52') => {
    const old = () => { w.C(x, y + h - 0.06, z, wd, 0.06, dp, 'wood', NC); w.C(x, y, z, wd - 0.1, h - 0.06, dp - 0.1, 'paint', { color: '#3a3a3a', noNav: h < 0.5 }); }, X = wd >= dp, L = X ? wd : dp, D = X ? dp : wd, n = Math.max(1, Math.round(L / 2)); if (h < 0.6) { old(); return; }
    w.look('longtable', old, (put) => { for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n - 0.5) * L; into(put, 'longtable', X ? x + t : x, y, X ? z : z + t, X ? 0 : PI / 2, L / n - 0.02, h, D); } });
  };
  /** Pallet rack bay: uprights + shelves with boxes (a body meets one block, a round what is really there). */
  T.rack = (x0, z0, x1, z1, h = 4.5, seed = 1) => {
    const Rn = mulberry32(seed * 131 + 7);
    w.B(x0, 0, z0, x1, h, z1, 'metal', { visible: false, noBullet: true });   // nobody walks through it; a round is stopped by the shelves, posts and goods one sees
    const alongX = x1 - x0 > z1 - z0;
    for (let y = 0.15; y < h; y += 1.45) {
      w.B(x0, y, z0, x1, y + 0.08, z1, 'paint', { surface: 'metal', color: '#b8651e' });
      const L = alongX ? x1 - x0 : z1 - z0;
      for (let a = 0.2; a < L - 1; a += 1.5) {
        if (Rn() < 0.25) continue;
        const bh = 0.6 + Rn() * 0.6, col = Rn() < 0.5 ? '#9a8562' : Rn() < 0.5 ? '#6a7078' : '#8a6a44';
        const k = w.hash(x0 + a, z0, y * 7), load = k < 0.36 ? 'load_boxes' : k < 0.58 ? 'load_wrap' : k < 0.72 ? 'load_sacks' : k < 0.86 ? 'load_wrap_b' : 'shipcrate', [bx, bz, bw, bd] = alongX ? [x0 + a + 0.6, (z0 + z1) / 2, 1.2, z1 - z0 - 0.2] : [(x0 + x1) / 2, z0 + a + 0.6, x1 - x0 - 0.2, 1.2];
        w.look(load, () => w.C(bx, y + 0.08, bz, bw, bh, bd, 'paint', { surface: 'wood', color: col }), (put) => into(put, load, bx, y + 0.08, bz, 0, bw - 0.04, bh, bd));
      }
    }
    const ends = alongX ? [[x0, z0], [x0, z1], [x1, z0], [x1, z1], [(x0 + x1) / 2, z0], [(x0 + x1) / 2, z1]] : [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [x0, (z0 + z1) / 2], [x1, (z0 + z1) / 2]];
    for (const [px, pz] of ends) w.C(px, 0, pz, 0.1, h, 0.1, 'paint', { surface: 'metal', color: '#2f4f7a' });
  };
  /** Small open fishing boat lying on the ground at height y (bow towards +along). */
  T.boat = (x, z, along, len, y, color = '#d8d6cc', cabin = false) => {
    const hw = len * 0.16, hl = len / 2;
    const bx = (a0, a1, b0, b1, y0, y1, mat, o) => (along === 'x' ? w.B(x + a0, y0, z + b0, x + a1, y1, z + b1, mat, o) : w.B(x + b0, y0, z + a0, x + b1, y1, z + a1, mat, o));
    bx(-hl, hl * 0.55, -hw, hw, y, y + 1.0, 'hb_hull', { color, surface: 'wood' });
    bx(hl * 0.55, hl * 0.82, -hw * 0.7, hw * 0.7, y, y + 1.05, 'hb_hull', { color, surface: 'wood' });
    bx(hl * 0.82, hl, -hw * 0.35, hw * 0.35, y + 0.1, y + 1.1, 'hb_hull', { color, surface: 'wood' });
    bx(-hl, hl * 0.55, -hw - 0.04, hw + 0.04, y + 0.55, y + 0.68, 'paint', { collide: false, color: '#2a4a6a' });
    bx(-hl + 0.2, hl * 0.5, -hw + 0.15, hw - 0.15, y + 1.0, y + 1.02, 'wood', NC);
    if (cabin) { bx(-hl * 0.6, -hl * 0.05, -hw * 0.7, hw * 0.7, y + 1.0, y + 2.5, 'hb_hull', { color: '#e4e2da', surface: 'wood' }); bx(-hl * 0.62, -hl * 0.03, -hw * 0.74, hw * 0.74, y + 1.75, y + 2.2, 'paint', { collide: false, color: '#1c2226' }); K.cyl(along === 'x' ? x - hl * 0.3 : x, y + 2.5, along === 'x' ? z : z - hl * 0.3, 0.04, 1.8, '#8a8d8f', { seg: 5 }); }
  };
  return portModels(w, T);
}

export function buildPort(w, K, rt) {
  const T = makeTools(w, K);
  quay(w, K, T);
  roads(w, K, T);
  embankment(w, K, T);
  village(w, K, T);
  coop(w, K, T);
  warehouse(w, K, T);
  coldStore(w, K, T);
  terminal(w, K, T);
  cranes(w, K, T);
  market(w, K, T);
  office(w, K, T);
  pier(w, K, T);
  boatYard(w, K, T);
  breakwater(w, K, T, rt);
  flats(w, K, T);
  perimeter(w, K, T);
  if (w.props.on) { for (const f of K.late || []) f(); wear(w); lights(w, K); harborWork(w, K); } else quayWork(w, K);
}

/** Lamp head of the plain look (low quality, phones): dark by day, on after dark. */
function nightBox(w, x0, y0, z0, x1, y1, z1) {
  if (!w.M.lampNight) { w.M.lampNight = new THREE.MeshStandardMaterial({ color: '#b9b6aa', emissive: new THREE.Color('#ffd9a0'), emissiveIntensity: 2.2, roughness: 0.5 }); (w.nightMats ||= []).push(w.M.lampNight); }
  w.B(x0, y0, z0, x1, y1, z1, 'lampNight', { collide: false });
}
// ------------------------------------------------------------ what still has power at night: pools of light on the way from place to place, dark between them
function lights(w, K) {
  const L = townLights(w), hood = (x, y, z, wx, wz) => w.B(x - wx / 2, y, z - wz / 2, x + wx / 2, y + 0.09, z + wz / 2, 'paint', { collide: false, color: '#43484a' });
  for (const [x, z] of [[46, -72], [77, -109], [108, -66]]) { for (const dx of [-0.8, 0.8]) L.halo(x + dx, 17.6, z, 4.2, '#f4f0e0', 2.4); L.spot(x, 17.5, z, 32, 36, true, true); }      // yard masts
  for (const x of [-1.7, 1.7]) { L.wall(x, 5.95, -45.35, 0, 1, 0.9, 12, 1.0); K.bar([x, 4.3, -45.5], [x, 6.09, -45.5], 0.05, '#3c4143'); K.bar([x, 6.07, -45.52], [x, 6.07, -45.33], 0.05, '#3c4143'); }                                      // the port sign
  L.wall(-55.5, 3.7, -28.15, 0, -1, 6, 15); L.wall(-70.15, 2.9, -4.5, -1, 0, 7, 17); L.wall(0.5, 4.75, -63.85, 0, 1, 6, 15); L.wall(28.5, 3.85, -67.85, 0, 1, 5, 13); L.wall(12.15, 4.6, -80.5, 1, 0, 4, 11);      // doors one has to find
  for (const x of [22, 31]) { hood(x, 13.55, 1.6, 0.5, 0.4); w.B(x - 0.2, 13.5, 1.45, x + 0.2, 13.55, 1.75, 'tlampN', { collide: false }); K.bar([x, 13.6, 1.6], [x, 14.1, 1.6], 0.05, '#4a3230'); L.halo(x, 13.4, 1.6, 2.6, '#f4f0e0'); } L.spot(26.5, 13.3, 1.6, 17, 26, true, true);      // under the girder of crane 1
  for (const [x, y, z] of [[17.5, DECK + 2.6, 10.5], [36.5, DECK + 2.6, 10.5]]) { K.rod([x + 1.7, DECK, z - 0.3], [x + 1.7, y + 0.1, z - 0.3], 0.03, 0.03, '#5a5e5c'); K.rod([x + 1.7, y + 0.1, z - 0.3], [x + 1.2, y + 0.1, z - 0.3], 0.02, 0.02, '#5a5e5c'); hood(x + 1.2, y + 0.02, z - 0.3, 0.26, 0.26); w.B(x + 1.12, y - 0.05, z - 0.38, x + 1.28, y + 0.02, z - 0.22, 'tlampN', { collide: false }); L.spot(x + 1.2, y - 0.1, z - 0.3, 2.6, 9, false, true); L.halo(x + 1.2, y - 0.02, z - 0.3, 1.4); }      // gangways
}

// ------------------------------------------------------------ eleven years of traffic, rain and salt on the concrete (pictures only)
function wear(w) {
  const t = w.traces, h = w.hash, Rn = mulberry32(4417); if (!t.on) return;
  const land = (x, z, r = 0.6) => [[0, 0], [r, r], [-r, r], [r, -r], [-r, -r]].every(([a, b]) => Math.abs(harborHeight(x + a, z + b)) < 0.03), free = (x, z, r) => land(x, z, r) && !(w.rooms || []).some((q) => x > q.x0 - 0.3 && x < q.x1 + 0.3 && z > q.z0 - 0.3 && z < q.z1 + 0.3);
  const AREAS = [[-94, -5, -22, 9, 1], [-14, -7, 90, 9, 1.2], [44, -112, 118, -48, 1], [-18, -33, 90, -10, 0.8], [95, 14, 118, 98, 1], [-94, 91, 56, 98, 0.9], [-118, 12, -98, 98, 0.8], [-116, -98, -28, -47, 0.8], [-48, -34, -22, 9, 0.8]];
  for (const [x0, z0, x1, z1, k] of AREAS) {
    const A = (x1 - x0) * (z1 - z0), at = (n, r, f) => { for (let i = 0; i < A / n * k; i++) { const x = x0 + Rn() * (x1 - x0), z = z0 + Rn() * (z1 - z0), q = Rn(), p = Rn(), s = Rn(); if (free(x, z, r)) f(x, z, q, p, s); } };
    at(46, 1.2, (x, z, q, p, s) => (x > -52 && x < -28 && z > -62 && z < -47) || t.floor('crack_' + 'abcd'[Math.floor(q * 4)], x, z, 2.6 + 2.4 * s, 1.3 + 1.2 * s, p * 6.28, { y: 0, a: 0.35 + 0.35 * q, tint: [1.25, 1.12, 0.86], flip: s < 0.5 }));
    at(420, 1.0, (x, z, q, p, s) => t.floor('hole_' + 'abcd'[Math.floor(q * 4)], x, z, 0.7 + 0.9 * s, 0.7 + 0.9 * s, p * 6.28, { y: 0, a: 0.8, tint: [0.62, 0.70, 0.95] }));
    at(120, 0.8, (x, z, q, p, s) => { if (q < 0) t.floor('ring', x, z, 0.5 + 0.8 * s, 0.45 + 1.3 * q, p * 6.28, { y: 0, a: 0.12 + 0.3 * q }); });
    at(130, 1.0, (x, z, q, p, s) => t.floor('soot', x, z, 0.7 + 1.9 * s * s, 0.6 + 1.7 * s * q, p * 6.28, { y: 0, a: 0.30 + 0.35 * q, tint: [0.7, 0.66, 0.6] }));   // oil
    at(260, 2.0, (x, z, q, p, s) => t.floor('skid', x, z, 4.5 + 3 * s, 2.2 + q, (p < 0.7 ? 0 : 1.57) + (q - 0.5) * 0.5, { y: 0, a: 0.35 + 0.25 * s }));
  }
  // litter and sand blown against the kerbs of the road, the parapet of the mole and the sea wall
  for (let x = -116; x < 116; x += 4.1) for (const [z, s] of [[-44.9, 0], [-35.1, Math.PI], [99.15, 0]]) { const q = h(x, z, 4); if (q < 0.45 || (z > 90 && x > 56)) continue; const X = x + 2 * q; if (free(X, z, 0.35)) t.floor('drift', X, z, 3.2 + q, 0.85, s, { y: 0, a: 0.45 + 0.5 * q, flip: q < 0.7 }); }
  // the quay faces: weeping joints and rust below the bollards, moss over the tide line
  for (const [a, b] of [[-84, -20], [-16, -6], [58, 74], [80, 92]]) { t.leak('x', 10.635, a, b, -3.2, 0.02, 1, 0.95); for (let x = a; x < b - 2; x += 2.6) { const q = h(x, 21); if (q > 0.5) t.wall(q > 0.75 ? 'moss_a' : 'moss_b', 'x', 10.64, x, x + 2.4, -1.15, -0.15, 1, 0.8, { flip: q > 0.62 }); if (q < 0.22) t.wall('rust', 'x', 10.64, x + 1, x + 1.5, -1.7, 0.03, 1, 0.8); } }
  t.leak('x', 89.365, -95.4, 58, -3.0, 0.02, -1, 0.9); t.leak('z', -95.365, 10.6, 58, -3.0, 0.02, 1, 0.9); t.leak('z', 91.365, 10.6, 50, -3.0, 0.02, -1, 0.9); t.leak('z', 91.365, 54, 100, -3.0, 0.02, -1, 0.9);
  // worn yellow edge of the main quay
  for (const [a, b] of [[-91, -84.5], [-83.5, -21], [-15, 15.5], [19.5, 34.5], [38.5, 74], [80, 91]]) for (let x = a; x < b; x += 1.1) { const q = h(x, 9.5); if (q < 0.34) continue; w.B(x, 0, 9.62, Math.min(b, x + 0.35 + q), 0.006, 9.76, 'paint', { collide: false, color: q < 0.7 ? '#80713c' : '#9a8436' }); }
}

// ------------------------------------------------------------ quay walls, ramps, apron furniture
function quay(w, K, T) {
  const Y0 = -4.2, TOP = 0.05, col = { color: '#8f8d85' };
  const wz = (x0, x1, z, side) => w.B(x0, Y0, side > 0 ? z : z - 0.6, x1, TOP, side > 0 ? z + 0.6 : z, 'concrete', { uvs: 0.3 });   // wall along x, body on the `side` (basin side)
  const wx = (z0, z1, x, side) => w.B(side > 0 ? x : x - 0.6, Y0, z0, side > 0 ? x + 0.6 : x, TOP, z1, 'concrete', { uvs: 0.3 });
  // main quay (z = 10): the ship's hull takes over between x −6 and 58
  for (const [a, b] of [[-96, -92], [-84, -20], [-16, -6], [58, 74], [80, 92]]) wz(a, b, 10, 1);
  // west shore (x = −96), breakwater inner face (z = 90), head, east pier west face (x = 92)
  wx(10.6, 58, -96, 1); wx(70, 90, -96, 1);
  wz(-95.4, -40, 90, -1); wz(-34, 58, 90, -1);
  wz(57.4, 74.6, 84, -1); wx(84, 90, 58, -1); wx(84, 100, 74, 1);
  wx(10.6, 50, 92, -1); wx(54, 100, 92, -1);
  // weed / tide line on the wall faces (dark band below the high-water mark)
  for (const [a, b] of [[-84, -20], [-16, -6], [58, 74], [80, 92]]) w.B(a, Y0, 10.6, b, -0.7, 10.63, 'paint', { collide: false, color: '#3a4236' });
  w.B(-95.4, Y0, 89.37, 58, -0.7, 89.4, 'paint', { collide: false, color: '#3a4236' });
  // ramps: solid wedges (collision = the height profile)
  for (const q of RAMPS) {
    const r = q.r;
    if (q.gang || q.road) continue;
    const zm = (r.z0 + r.z1) / 2, xm = (r.x0 + r.x1) / 2;
    const yA = q.a === 'm' ? basinH(q.axis === 'z' ? xm : r.x0, q.axis === 'z' ? r.z0 : zm) : q.a;
    const yB = q.b === 'm' ? basinH(q.axis === 'z' ? xm : r.x1, q.axis === 'z' ? r.z1 : zm) : q.b;
    K.wedge(r.x0, r.z0, r.x1, r.z1, Y0, yA + 0.01, yB + 0.01, q.axis, q.rubble ? (w.props.on ? '#a5a294' : '#6f6c64') : '#84827a', w.props.on ? '#99968a' : '#77756d', q.rubble ? ['rock', 'rock'] : ['rock', 'rock'], q.rubble ? null : (y) => (y < -1.55 ? '#585d49' : y < -1.2 ? '#6d705a' : y < -0.85 ? '#918f7f' : y < -0.6 ? '#b3b0a2' : '#cfccc0'));
    if (q.steps) {   // step edges painted on the slope
      const n = 9;
      for (let i = 1; i < n; i++) { const t = i / n, y = yA + (yB - yA) * t; if (q.axis === 'z') w.B(r.x0, y - 0.01, r.z0 + (r.z1 - r.z0) * t - 0.03, r.x1, y + 0.05, r.z0 + (r.z1 - r.z0) * t + 0.03, 'concrete', NC); else w.B(r.x0 + (r.x1 - r.x0) * t - 0.03, y - 0.01, r.z0, r.x0 + (r.x1 - r.x0) * t + 0.03, y + 0.05, r.z1, 'concrete', NC); }
    }
    if (q.rubble) { const Rn = mulberry32(91); for (let i = 0; i < 16; i++) { const x = r.x0 + Rn() * 6, z = r.z0 + Rn() * 8, s = 0.3 + Rn() * 0.5; K.cyl(x, harborHeight(x, z) - 0.1, z, s, s * 0.8, '#7a776f', { seg: 5, rTop: s * 0.6 }); } }
  }
  // gangway ramps up to the ship's deck: steel plate wedges with side rails
  for (const q of RAMPS.filter((q) => q.gang)) {
    const r = q.r;
    K.wedge(r.x0, r.z0, r.x1, r.z1, 0, 0.02, DECK + 0.02, 'z', w.props.on ? '#c6c7c0' : '#6d7073', w.props.on ? '#a3a7a6' : '#4a4d4f', ['deck', 'hull']);
    if (w.props.on) { const L = r.z1 - r.z0, Y = (t) => 0.02 + DECK * t; for (let d = 0.22; d < L; d += 0.36) K.bar([r.x0 + 0.12, Y(d / L) + 0.012, r.z0 + d], [r.x1 - 0.12, Y(d / L) + 0.012, r.z0 + d], 0.03, '#6a6660'); for (const x of [r.x0 + 0.03, r.x1 - 0.03]) K.bar([x, Y(0) + 0.05, r.z0], [x, Y(1) + 0.05, r.z1], 0.09, '#a08228'); }   // treads and kerbs
    for (const x of [r.x0 + 0.05, r.x1 - 0.05]) for (let i = 0; i < 5; i++) { const L = r.z1 - r.z0, h = DECK * (i + 0.5) / 5; w.B(x - 0.03, h - 0.12, r.z0 + L * i / 5, x + 0.03, h + 1.0, r.z0 + L * (i + 1) / 5, 'metal', { visible: false, noBullet: true, noNav: true }); }
    for (const x of [r.x0 + 0.05, r.x1 - 0.05]) { K.bar([x, 1.0, r.z0], [x, DECK + 1.0, r.z1], 0.05, '#c8a020'); K.bar([x, 0, r.z0], [x, 1.0, r.z0], 0.05, '#c8a020'); K.bar([x, DECK * 0.5, (r.z0 + r.z1) / 2], [x, DECK * 0.5 + 1.0, (r.z0 + r.z1) / 2], 0.05, '#c8a020'); }
  }
  // drain outfall (extract on the flats): dark arch in the quay wall + trickle
  w.B(-75.6, MUD0 - 0.4, 10.6, -72.4, MUD0 + 1.5, 10.66, 'paint', { collide: false, color: '#0c0e0e' });
  w.B(-75.9, MUD0 + 1.5, 10.6, -72.1, MUD0 + 1.75, 10.8, 'concrete', NC);
  for (const x of [-75.9, -72.4]) w.B(x, MUD0 - 0.4, 10.6, x + 0.3, MUD0 + 1.5, 10.8, 'concrete', NC);
  for (let i = 0; i < 5; i++) w.B(-75.4 + i * 0.7, MUD0 - 0.4, 10.66, -75.3 + i * 0.7, MUD0 + 1.5, 10.72, 'rust', NC);
  K.sign('排水路 3号', -74, MUD0 + 1.9, 10.6, 's', 1.8, 0.3, { bg: '#c8a020', fg: '#1a1a1a' });
  // apron furniture: bollards, lamp posts, tyre fenders
  for (let x = -90; x <= 90; x += 12) if (x < -92 || x > -84) T.bollard(x + 0.5, 9.2);
  for (let z = 20; z <= 80; z += 12) { T.bollard(-97, z); T.bollard(93, z); }
  for (let x = -80; x <= 50; x += 14) T.bollard(x, 90.9);
  for (const x of [-78, -30, -12, 66, 86]) T.lampPost(x, 6.5, 8);
  for (const x of [-60, -20, 20]) T.lampPost(x, 95.5, 6);
  for (const z of [30, 62, 88]) T.lampPost(98, z, 8);
  for (let x = -80; x <= 88; x += 9) if (x < -6 || x > 58) { if (!w.props.on) { K.cyl(x, -1.1, 10.62, 0.42, 0.22, '#141414', { axis: 'z', seg: 10 }); continue; }
    const s = 0.42 + 0.08 * w.hash(x, 3); if (basinH(x, 11) > -1.2) continue; K.tyre(x, -0.72, 10.78, s, 0.14); if (w.hash(x, 7) > 0.35) K.tyre(x + 0.04, -0.72 - s * 1.9, 10.78, s * 0.96, 0.13); for (const d of [-0.16, 0.16]) K.bar([x + d, 0.06, 10.5], [x + d * 0.9, -0.42, 10.78], 0.022, '#54473c'); }
}

// ------------------------------------------------------------ roads
function roads(w, K, T) {
  const road = (x0, z0, x1, z1) => w.B(x0, 0, z0, x1, 0.02, z1, 'asphalt', { collide: false, uvs: 0.12 });
  road(-126, -44, 126, -36);            // coastal road
  road(-24, -100, -16, -44);            // up to the underpass
  road(92, -36, 100, 10);               // pier access
  for (let x = -118; x < 120; x += 8) w.B(x, 0.02, -40.08, x + 3.5, 0.03, -39.92, 'paint', { collide: false, color: '#c9c6b4' });
  for (let z = -98; z < -46; z += 8) w.B(-20.08, 0.02, z, -19.92, 0.03, z + 3.5, 'paint', { collide: false, color: '#c9c6b4' });
  if (w.props.on) {   // where asphalt meets the concrete of the port: a gutter in 2 m stones, a grating every 12 m, a worn edge line
    const NCc = (c) => ({ collide: false, color: c });
    const gutter = (z, a, b, s) => { for (let x = a; x < b; x += 2) if (!(x > -26 && x < -15 && s < 0) && !(x > 90 && x < 101 && s > 0)) { const h = w.hash(x, z); w.B(x + 0.012, 0, Math.min(z, z + s * 0.45), x + 1.988, 0.026 + h * 0.006, Math.max(z, z + s * 0.45), 'concrete', NCc(['#b4b0a6', '#a5a298', '#bdb9ae'][Math.floor(h * 3)])); } w.B(a, 0, Math.min(z + s * 0.45, z + s * 0.5), b, 0.012, Math.max(z + s * 0.45, z + s * 0.5), 'paint', NCc('#35332d'));
      for (let x = a + 5; x < b; x += 12) { if ((x > -26 && x < -15 && s < 0) || (x > 90 && x < 101 && s > 0)) continue; w.B(x, 0.02, z + s * 0.225 - 0.19, x + 0.62, 0.036, z + s * 0.225 + 0.19, 'paint', NCc('#141413')); for (let k = 0; k < 9; k++) w.B(x + 0.02 + k * 0.068, 0.03, z + s * 0.225 - 0.17, x + 0.05 + k * 0.068, 0.042, z + s * 0.225 + 0.17, 'metal', NCc('#6a625a')); } };
    gutter(-44, -126, 126, -1); gutter(-36, -126, 126, 1);
    for (const z of [-43.55, -36.45]) for (let x = -124; x < 124; x += 1.5) { const h = w.hash(x, z, 2); if (h < 0.42) continue; w.B(x, 0.02, z - 0.06, x + 0.5 + h, 0.0225, z + 0.06, 'paint', NCc(h < 0.7 ? '#8f8d80' : '#aeab9c')); }
  }
  // wrecks / cover along the coastal road
  w.vehicle(-72, -38.5, PI / 2, 'truck'); w.vehicle(-44, -41.5, PI / 2, 'car'); w.vehicle(6, -38, PI / 2, 'van'); w.vehicle(46, -42, PI / 2, 'car'); w.vehicle(70, -38, PI / 2, 'truck');
  w.vehicle(-20.5, -62, 0, 'car'); w.vehicle(96, -12, 0, 'van');
  for (const [x, z] of [[-96, -43], [-30, -37], [30, -43], [88, -37]]) { w.C(x, 0, z, 2.4, 0.85, 0.6, 'concreteDark'); }
  T.lampPost(-90, -45.2, 7); T.lampPost(-40, -45.2, 7); T.lampPost(12, -45.2, 7); T.lampPost(60, -45.2, 7); T.lampPost(104, -34.8, 7);
  w.B(-2.7, 4.21, -45.47, 2.7, 5.65, -45.41, 'paint', { collide: false, color: '#6d7274' });   // the board itself: the lettering is on its front only
  K.sign('灰浦港', 0, 5.2, -45.4, 's', 5.4, 0.9, { bg: '#1d4a7a', sub: 'HAIURA PORT' });
  K.sign('← 魚市場　　コンテナ埠頭 →', 0, 4.46, -45.4, 's', 5.4, 0.5, { bg: '#e6e3d6', fg: '#1d2f45' });
  for (const x of [-2.5, 2.5]) K.cyl(x, 0, -45.6, 0.1, 5.7, '#5a5e60', { seg: 6 });
  w.C(0, 0, -45.6, 5.4, 0.5, 0.3, 'concrete', { noNav: false });
}

// ------------------------------------------------------------ railway embankment + flooded underpass (north edge)
function embankment(w, K, T) {
  const Z0 = -128, Z1 = -114, H = 4;
  w.B(-128, 0, Z0, UNDER.flat.x0 - 0.4, H, Z1, 'concrete', { uvs: 0.2 });
  w.B(UNDER.flat.x1 + 0.4, 0, Z0, 128, H, Z1, 'concrete', { uvs: 0.2 });
  w.B(UNDER.flat.x0 - 0.4, 0.7, Z0, UNDER.flat.x1 + 0.4, H, Z1, 'concrete', { uvs: 0.2 });               // deck over the underpass
  w.B(-128, H, Z0, 128, H + 0.25, Z1 + 0.3, 'concreteDark', { uvs: 0.3 });                              // ballast
  for (const z of [-124.2, -122.8, -119.2, -117.8]) w.B(-128, H + 0.25, z - 0.04, 128, H + 0.4, z + 0.04, 'metal', NC);
  for (let x = -124; x < 128; x += 28) { K.cyl(x, H + 0.25, -115.6, 0.12, 6.2, '#4f5356', { seg: 6 }); K.bar([x, H + 5.9, -115.6], [x, H + 5.9, -125], 0.1, '#4f5356'); }
  K.bar([-128, H + 5.6, -123.5], [128, H + 5.6, -123.5], 0.03, '#1c1c1c'); K.bar([-128, H + 5.6, -118.5], [128, H + 5.6, -118.5], 0.03, '#1c1c1c');
  // derelict freight wagons on the far track (silhouette)
  for (const [x, c] of [[-70, '#5a3a2a'], [-55.5, '#3a4a4a'], [40, '#4a3a30'], [54.5, '#5a5a52'], [69, '#3a3a40']]) { sitModel(w, x < 0 ? 'wagon_box' : x < 50 ? 'wagon_tank' : 'wagon_open', x, H + 0.17, -123.5, 13, 'x', () => { w.B(x - 6.5, H + 0.9, -125, x + 6.5, H + 4.0, -122.2, 'container', { color: c, uvs: 0.4 }); w.B(x - 6.5, H + 0.45, -124.6, x + 6.5, H + 0.9, -122.6, 'paint', { collide: false, color: '#1c1c1e' }); }); }
  // the cut: walls beside the ramp and the tunnel
  const u = UNDER;
  for (const x of [u.flat.x0 - 0.4, u.flat.x1]) {
    w.B(x, u.y - 0.3, Z0, x + 0.4, 0.7, Z1, 'concreteDark', { uvs: 0.3 });           // tunnel walls
    w.B(x, u.y - 0.3, Z1, x + 0.4, 0.9, -100, 'concrete', { uvs: 0.3 });             // open cut + parapet
  }
  w.B(u.flat.x0, u.y - 0.3, -126.3, u.flat.x1, 0.7, -126, 'paint', { color: '#0a0c0c' });                   // dark end (collapsed further in)
  w.B(u.flat.x0, u.y - 0.1, Z0, u.flat.x1, u.y, Z1 + 6, 'asphalt', { collide: false, uvs: 0.12 });       // road bed
  K.wedge(u.ramp.x0, u.ramp.z0, u.ramp.x1, u.ramp.z1, u.y - 0.5, u.y + 0.01, 0.01, 'z', '#4b4b4c', '#4b4b4c');
  w.B(u.flat.x0 - 0.4, 0.7, Z1, u.flat.x1 + 0.4, 1.3, Z1 + 0.25, 'paint', { collide: false, color: '#c8a020' });   // height bar
  K.sign('冠水注意 通行止', -20, 1.9, Z1 + 0.2, 's', 4.2, 0.7, { bg: '#b8281e', fg: '#f4f0e0', sub: 'FLOODED — ROAD CLOSED' });
  K.sign('桁下 2.6m', -20, 1.0, Z1 + 0.27, 's', 2.4, 0.4, { bg: '#c8a020', fg: '#1a1a1a' });
  // abandoned car half under water + barriers at the top of the ramp
  w.model('car', -21.7, u.y, -119.35, 0.03, () => {
  w.B(-22.6, u.y, -121.5, -20.8, u.y + 1.25, -117.2, 'paint', { color: '#5a6a5a', surface: 'metal' });
  w.B(-22.5, u.y + 1.25, -120.6, -20.9, u.y + 1.75, -118.4, 'paint', { color: '#1e2428', surface: 'glass' });
  }, { tint: '#5a6a5a', s: [0.97, 1.1, 0.96] });
  w.C(-22.5, 0, -99.2, 2.4, 0.85, 0.6, 'concreteDark'); w.C(-17, 0, -98.6, 1.6, 0.85, 0.6, 'concreteDark');
  K.glowBox(-23.9, 0.1, -113.9, -23.7, 0.3, -113.7, '#ff5a20');
}

// ------------------------------------------------------------ fishing village (north-west)
function village(w, K, T) {
  const Rn = mulberry32(4401);
  const col = () => PLASTER[Math.floor(Rn() * PLASTER.length)], rf = () => ROOFS[Math.floor(Rn() * ROOFS.length)];
  // closed houses
  for (const [x0, z0, x1, z1, ridge, front] of [
    [-115, -110, -105, -101, 'x', 's'], [-87, -110, -77, -101, 'x', 's'], [-59, -110, -52, -101, 'z', 's'],
    [-99, -94, -89, -85, 'x', 'n'], [-70, -94, -60, -85, 'x', 's'],
    [-97, -78, -86, -68, 'x', 'n'], [-66, -78, -56, -68, 'x', 's'],
  ]) T.house(x0, z0, x1, z1, 3.0 + Rn() * 0.5, col(), rf(), ridge, front);
  // enterable houses
  const H = (x0, z0, x1, z1, doors, wins, inside) => { T.bld({ x0, z0, x1, z1, h: 2.9, color: col(), roof: 'gable', roofColor: rf(), ridge: 'x', doors, wins, floorMat: 'wood', slabMat: 'wood' }); inside?.(); };
  H(-101, -110, -91, -101, { s: [{ at: -95.5 }] }, { s: [{ at: -98.5 }], e: [{ at: -105.5 }], n: [{ at: -96 }] }, () => {
    T.table(-99.4, -108.6, 1.6, 1.0); w.C(-92.2, 0, -108.2, 1.2, 0.5, 2.6, 'paint', { color: '#5a4a4a' }); w.C(-99.5, 0, -103, 0.8, 1.8, 0.5, 'wood');
    w.lootAt('jacket', -99.4, 0.8, -108.6, 0.4); w.lootAt('crate', -92.4, 0, -103.2); w.lootAt('filing', -100.3, 0, -105.6, PI / 2);
  });
  H(-73, -110, -63, -101, { s: [{ at: -67.5 }] }, { s: [{ at: -70.5 }], w: [{ at: -105.5 }] }, () => {
    T.table(-64.4, -108.4, 1.0, 1.8); w.C(-71.6, 0, -108.6, 2.2, 0.45, 1.4, 'paint', { color: '#4a5a6a' });
    w.lootAt('medcase', -64.4, 0.8, -108.4); w.lootAt('jacket', -71.6, 0.45, -108.6); w.lootAt('toolbox', -64, 0, -102.2);
  });
  H(-115, -94, -103, -85, { n: [{ at: -111.5 }], e: [{ at: -89.5 }] }, { n: [{ at: -106 }], s: [{ at: -111 }, { at: -106 }] }, () => {   // 民宿 (guest house)
    w.wall('z', -109, -94, -85, 0, 2.9, 0.2, 'hb_wall', [{ at: -90.5, w: 2, y0: 0, y1: 2.2 }], { color: '#b5a894' });
    w.C(-113.6, 0, -86.2, 2.0, 0.45, 1.4, 'paint', { color: '#6a4a4a' }); T.table(-105, -86, 2.0, 1.0); w.C(-104, 0, -93.2, 1.4, 1.9, 0.5, 'wood');
    w.lootAt('safe', -114.2, 0, -93.2, PI / 2); w.lootAt('jacket', -113.6, 0.45, -86.2); w.lootAt('crate', -106.6, 0, -93); w.lootAt('computer', -105, 0.8, -86);
  });
  K.sign('民宿 しおかぜ', -108.5, 2.6, -94.15, 'n', 3.0, 0.5, { bg: '#e8e2d0', fg: '#2a3a5a' });
  H(-85, -94, -74, -85, { n: [{ at: -79.5 }], s: [{ at: -79.5 }] }, { n: [{ at: -83 }], s: [{ at: -76.5 }], e: [{ at: -89.5 }] }, () => {
    w.C(-83.8, 0, -86, 1.4, 0.9, 0.6, 'wood'); T.table(-75.4, -91.6, 1.0, 1.6);
    w.lootAt('toolbox', -83.8, 0.9, -86); w.lootAt('crate', -75, 0, -86.2); w.lootAt('jacket', -75.4, 0.8, -91.6, 1);
  });
  // net shed (open front) and the tackle shop
  T.bld({ x0: -115, z0: -78, x1: -101, z1: -68, h: 3.4, mat: 'hb_corr', color: '#7d8a80', roof: 'gable', ridge: 'x', roofColor: '#4a4f55', doors: { s: [{ at: -108, w: 8, h: 2.8 }] }, floorMat: 'concreteDark', slabMat: 'wood' });
  if (w.props.on) [['#4a3826', 0.62], ['#2b2a27', 0.86], ['#6e4a26', 0.56], ['#3f372c', 0.74]].forEach(([c, h], i) => netHeap(w, -113.6 + i * 1.5, -76.75, 0.74, 0.86, h, c));
  else for (let i = 0; i < 4; i++) w.model('netheap', -113.6 + i * 1.5, 0, -76.6, i * 1.7, () => { K.cyl(-113.6 + i * 1.5, 0, -76.6, 0.55, 0.7, ['#3a5a4a', '#5a5a3a', '#2a4a5a', '#6a4a2a'][i], { seg: 9 }); w.C(-113.6 + i * 1.5, 0, -76.6, 1.0, 0.7, 1.0, 'wood', { visible: false }); }, { s: [0.55, 1.1, 0.7] });
  w.C(-103, 0, -75, 1.6, 1.2, 3.0, 'wood'); w.lootAt('crate', -106.4, 0, -76.8); w.lootAt('toolbox', -103, 1.2, -75); w.lootAt('crate', -112, 0, -70.2, 0.6);
  H(-82, -78, -70, -68, { n: [{ at: -75.5 }], s: [{ at: -75.5 }] }, { n: [{ at: -79.5, w: 2.2 }], s: [{ at: -79.5, w: 2.2 }] }, () => {   // 釣具店
    w.B(-81.6, 0, -73.6, -77.8, 1.0, -72.8, 'wood'); w.C(-70.8, 0, -73, 0.5, 1.9, 5, 'wood');
    w.lootAt('filing', -81.2, 0, -69.2, PI / 2); w.lootAt('jacket', -80, 1.0, -73.2); w.lootAt('crate', -72.4, 0, -69.4); w.lootAt('weaponbox', -78, 0, -76.9);
  });
  K.sign('つり具 エサ 氷', -76, 2.55, -78.2, 'n', 4.4, 0.6, { bg: '#f0e8c8', fg: '#a8281e' });
  // yard: net racks, boats on stands, low walls, well
  for (const [x, z] of [[-110, -58], [-102, -58], [-94, -54]]) { for (const dx of [-2.4, 2.4]) K.cyl(x + dx, 0, z, 0.06, 2.2, '#6a5a44', { seg: 5 }); K.bar([x - 2.4, 2.2, z], [x + 2.4, 2.2, z], 0.06, '#6a5a44'); K.quad([x - 2.3, 2.15, z], [x + 2.3, 2.15, z], [x + 2.3, 0.5, z + 0.5], [x - 2.3, 0.5, z + 0.5], '#3a5a50'); w.C(x, 0, z + 0.2, 4.8, 2.2, 0.5, 'tarp', { visible: false, surface: 'wood', noBullet: true }); }
  T.boat(-78, -57, 'x', 7, 0.5, '#cfd4cc'); for (const dx of [-2, 2]) w.C(-78 + dx, 0, -57, 0.3, 0.5, 2.2, 'wood');
  T.boat(-62, -60, 'z', 6, 0.5, '#b8c4cc'); for (const dz of [-1.6, 1.6]) w.C(-62, 0, -60 + dz, 2.0, 0.5, 0.3, 'wood');
  w.C(-88, 0, -62, 1.4, 0.8, 1.4, 'concrete'); K.cyl(-88, 0.8, -62, 0.5, 0.05, '#1a2224', { seg: 10 });
  for (const [x0, z0, x1, z1] of [[-116, -64, -106, -63.7], [-70, -50, -56, -49.7], [-98, -50, -84, -49.7], [-52.3, -100, -52, -88]]) w.B(x0, 0, z0, x1, 1.3, z1, 'concreteDark', { uvs: 0.4 });
  for (const [x, z] of [[-91, -97], [-76, -98], [-62, -97], [-102, -81], [-72, -82], [-58, -81], [-100, -62], [-70, -64]]) w.model('pole', x, 0, z, 0, () => { K.cyl(x, 0, z, 0.1, 6.5, '#5a4f42', { seg: 6 }); K.bar([x - 0.9, 6.0, z], [x + 0.9, 6.0, z], 0.08, '#5a4f42'); w.C(x, 0, z, 0.24, 6.4, 0.24, 'wood', { visible: false, noNav: true }); }, { s: [0.86, 6.35 / 7.95, 0.86] });
  for (const [x, z] of [[-103, -97.5], [-89, -98], [-75, -96.5], [-101, -82], [-87, -81.5], [-72.5, -80.5]]) T.fishbox(x, z, 3);
  T.drum(-60.6, -84.2, '#6a3a2a'); T.drum(-59.8, -85, '#3a5a6a'); T.crate(-90, -84, 1.1); T.crate(-104, -99.6, 1.0);
  w.vehicle(-56, -72, 0, 'van'); w.vehicle(-84, -98.4, PI / 2, 'car');
  w.lootAt('jacket', -88, 0.8, -62); w.lootAt('crate', -57.6, 0, -86.6); w.lootAt('toolbox', -79.6, 0, -55.2, 0.5);
}

// ------------------------------------------------------------ fishermen's co-op (two storeys)
function coop(w, K, T) {
  const x0 = -46, z0 = -80, x1 = -30, z1 = -62, F2 = 3.4, col = '#a7ada6';
  T.bld({ x0, z0, x1, z1, h: 3.15, color: col, doors: { s: [{ at: -37.5 }], e: [{ at: -70.5 }] }, wins: { s: [{ at: -42.5, w: 1.8 }, { at: -33, w: 1.8 }], n: [{ at: -40 }, { at: -34 }], w: [{ at: -74 }] }, hole: { x0: -45.85, z0: -69, x1: -44.2, z1: -64.2 }, roofColor: '#7a7a74' });
  T.bld({ x0, z0, x1, z1, y0: F2, h: 2.9, color: col, floor: false, wins: { s: [{ at: -42.5, w: 1.8 }, { at: -37.5, w: 1.8 }, { at: -33, w: 1.8 }], n: [{ at: -40 }, { at: -34 }], e: [{ at: -74 }, { at: -67 }], w: [{ at: -74 }] }, roofColor: '#6f6f6a' });
  w.stairs(-45.05, -64.2, 'n', 1.4, F2, 0, 'concrete');
  T.rail(-44.2, -69, -44.2, -64.2, F2); T.rail(-45.85, -64.15, -44.2, -64.15, F2);
  // 1F: counter hall + store room
  w.wall('x', -72, -44, -30, 0, 3.15, 0.2, 'hb_wall', [{ at: -35.5, w: 2, y0: 0, y1: 2.2 }], { color: '#b8b2a4' });
  w.B(-42, 0, -67.4, -33, 1.05, -66.8, 'board', { color: '#7a6448', surface: 'wood' }); T.table(-41, -77, 1.8, 0.9); w.fit('cabinet', 3, -31, 0, -77.5, 0.6, 1.9, 3.6, 'paint', { color: '#5a6068' }, { rep: true });
  w.lootAt('filing', -43.4, 0, -72.6); w.lootAt('jacket', -38, 1.05, -67.1); w.lootAt('crate', -32, 0, -73.2); w.lootAt('toolbox', -41, 0.8, -77); w.lootAt('crate', -36, 0, -78.8);
  // 2F: office (safe) + meeting room
  w.wall('x', -72, -46, -30, F2, 2.9, 0.2, 'hb_wall', [{ at: -37.5, w: 2, y0: 0, y1: 2.2 }], { color: '#b8b2a4' });
  T.table(-40, -76, 2.2, 1.0, F2); T.table(-33, -75, 1.0, 2.0, F2); w.fit('cabinet', 1, -45.3, F2, -77, 0.6, 1.8, 3.0, 'paint', { color: '#5a6068' }, { rep: true });
  T.table(-36, -66, 3.4, 1.3, F2, 0.75);
  w.lootAt('safe', -31, F2, -79.2); w.lootAt('computer', -40, F2 + 0.8, -76); w.lootAt('filing', -44.6, F2, -73.4, PI / 2); w.lootAt('jacket', -36, F2 + 0.75, -66); w.lootAt('medcase', -31, F2, -63.2);
  K.sign('灰浦漁業協同組合', -38, 2.75, -61.82, 's', 6.4, 0.8, { bg: '#22405a', sub: 'HAIURA FISHERIES CO-OP' });
  K.cyl(-32, F2 + 3.15, -78, 0.05, 4.5, '#8a8d8f', { seg: 5 });
  // yard between the co-op and the road: ice chest, pallets
  w.C(-49.5, 0, -56, 2.4, 1.9, 1.4, 'paint', { color: '#d4dadc', surface: 'metal', visible: !w.props.on }); w.C(-33, 0, -56.5, 1.2, 0.9, 1.2, 'wood'); w.C(-33, 0.9, -56.5, 1.0, 0.5, 1.0, 'wood');
  T.fishbox(-41, -58.4, 4); T.fishbox(-42.2, -58.4, 2); w.lootAt('crate', -46.4, 0, -59);
}

// ------------------------------------------------------------ warehouse No.1 (racks + mezzanine office)
function warehouse(w, K, T) {
  const x0 = -10, z0 = -100, x1 = 12, z1 = -64, H = 7, MZ = 3.4;
  T.bld({ x0, z0, x1, z1, h: H, mat: 'hb_corr', color: '#7f8f96', roof: 'gable', ridge: 'z', rise: 2.4, roofColor: '#4c5257', slabMat: 'hb_corr', floorMat: 'concreteDark', lamps: false,
    doors: { s: [{ at: 0.5, w: 4, h: 4.2 }], e: [{ at: -80.5, w: 4, h: 4.2 }], w: [{ at: -90.5 }] }, wins: { w: [{ at: -74, w: 3, y0: 4.2, y1: 5.4 }], e: [{ at: -70, w: 3, y0: 4.2, y1: 5.4 }, { at: -93, w: 3, y0: 4.2, y1: 5.4 }] } });
  (w.rooms ||= []).push({ x0, z0, x1, z1: -92, y0: 0, h: MZ - 0.2 }, { x0, z0: -92, x1, z1, y0: 0, h: H }, { x0, z0, x1, z1: -92, y0: MZ, h: H - MZ });
  K.sign('灰浦倉庫 第一', 1, 5.6, z1 + 0.18, 's', 7, 1.0, { bg: '#d8d4c4', fg: '#1d2a3a', sub: 'HAIURA WAREHOUSE No.1' });
  // racks (two aisles) + pallets + forklift
  T.rack(-8.6, -88, -7.2, -68, 4.6, 1); T.rack(-2.4, -88, -1, -70, 4.6, 2); T.rack(4.4, -88, 5.8, -70, 4.6, 3);
  w.vehicle(8.6, -70, 0, 'forklift');
  for (const [x, z, n] of [[-5, -67, 2], [8.6, -86, 3], [1.8, -66.4, 1], [-5.4, -90, 2]]) for (let i = 0; i < n; i++) w.C(x, i * 0.9, z, 1.2, 0.9, 1.2, 'wood');
  // mezzanine across the north end + office cabin
  w.B(x0, MZ - 0.25, z0, x1, MZ, -92, 'metal');
  for (const x of [-9.4, -3, 3.4, 9]) w.C(x, 0, -92.2, 0.25, MZ - 0.25, 0.25, 'metal', { noNav: true });
  w.stairs(11.0, -87.2, 'n', 1.4, MZ, 0, 'metal');
  T.rail(-10, -92, 10.2, -92, MZ);
  T.bld({ x0: -10, z0: -100, x1: -1, z1: -93.5, y0: MZ, h: 2.6, color: '#9aa0a2', t: 0.2, floor: false, lamps: false, doors: { e: [{ at: -96.5 }] }, wins: { s: [{ at: -6, w: 3 }] }, roofColor: '#6a6f72' });
  T.table(-8.6, -97, 1.0, 2.2, MZ); w.fit('cabinet', 0, -2, MZ, -99.3, 1.4, 1.8, 0.5, 'paint', { color: '#5a6068' }, { rep: true });
  w.lootAt('safe', -9.2, MZ, -94.4, PI / 2); w.lootAt('computer', -8.6, MZ + 0.8, -97); w.lootAt('filing', -4.4, MZ, -99.4);
  w.lootAt('weaponbox', 4, MZ, -98.6); w.lootAt('crate', 8, MZ, -97.4, 0.4); w.lootAt('military', 1.6, MZ, -95.4, PI / 2);
  // floor loot
  w.lootAt('crate', -5, 1.8, -67); w.lootAt('crate', 9.4, 0, -66); w.lootAt('toolbox', 10.6, 0, -77, PI / 2); w.lootAt('crate', -4.6, 0, -96.4); w.lootAt('weaponbox', 1.6, 0, -97.6); w.lootAt('crate', 8.6, 2.7, -86); w.lootAt('jacket', 6.6, 0, -98.6);
  // yard in front: containers, pallets, a truck at the dock
  w.vehicle(-4.5, -55.5, PI / 2, 'truck'); T.stack(7.5, -57.5, 'x', 6.06, 2, 1); T.crate(-13.6, -60, 1.2); T.crate(-13.6, -58.6, 1.2, 0.8);
  T.drum(13.4, -62.6); T.drum(14.2, -62, '#6a3a2a'); T.drum(14.1, -63.2, '#5a5a3a');
  // alley between the two warehouses
  w.C(15, 0, -90, 1.6, 1.3, 3.2, 'metal', { color: '#3a5a4a' }); T.crate(16.4, -74, 1.1); w.lootAt('jacket', 15, 1.3, -90);
}

// ------------------------------------------------------------ cold store with the locked freezer room
function coldStore(w, K, T) {
  const x0 = 18, z0 = -100, x1 = 40, z1 = -68, H = 5.4, col = '#c3ccce';
  T.bld({ x0, z0, x1, z1, h: H, mat: 'hb_corr', color: col, roofColor: '#8a9092', slabMat: 'concreteDark', floorMat: 'floor',
    doors: { s: [{ at: 28.5, w: 4, h: 3.4 }], w: [{ at: -80.5 }] }, wins: { s: [{ at: 36, w: 2.4, y0: 3.4, y1: 4.4 }, { at: 21, w: 2.4, y0: 3.4, y1: 4.4 }] } });
  K.sign('灰浦冷凍 第二冷蔵庫', 29, 4.6, z1 + 0.18, 's', 8, 0.9, { bg: '#b4babb', fg: '#173c64', sub: 'HAIURA COLD STORAGE' });
  // condenser units on the roof + pipes down the east wall
  for (const [x, z] of [[24, -92], [30, -92], [36, -92]]) { w.C(x, H + 0.25, z, 3.2, 1.4, 2.2, 'metal'); K.cyl(x, H + 1.65, z, 0.8, 0.12, '#2a2c2e', { seg: 10 }); }
  for (const z of [-96, -95.4]) K.bar([40.25, 0.2, z], [40.25, H + 0.6, z], 0.14, '#5a7a8a');
  // loading dock (outside, south): canopy + dock leveller + reefer trailers
  w.B(22, 3.5, -68, 36, 3.65, -64.4, 'hb_corr', { color: '#7f8f96' }); for (const x of [22.3, 35.7]) w.C(x, 0, -64.6, 0.2, 3.5, 0.2, 'metal', { noNav: true });
  w.container(36.6, -58, 'z', 12.19, '#d8dcdc'); w.B(35.4, 0, -51.6, 37.8, 2.6, -50.4, 'paint', { color: '#8a8f92', surface: 'metal' });
  w.container(21.2, -57, 'z', 6.06, '#c9d2d4', 0, true);
  w._foam = []; T.fishbox(26, -65.4, 4); T.fishbox(27.2, -65.4, 3); { const F = w._foam; w._foam = null; foamStacks(w, F); } coldYard(w); T.crate(31.6, -65.6, 1.1);
  // inside: packing hall (south), machine room (north-west), freezer (north-east, locked)
  w.wall('x', -86, 18, 26, 0, H, 0.3, 'hb_corr', [{ at: 22.5, w: 2, y0: 0, y1: 2.2 }], { color: '#aeb8ba' });
  for (const [x, z] of [[22, -74], [22, -79], [34.5, -74], [34.5, -79]]) { T.table(x, z, 3.0, 1.2, 0, 0.85); }
  w.look(['fishbox', 'evaporator'], () => w.C(39.38, 0, -76, 0.85, 2.05, 4.4, 'metal'), (put) => { for (let i = 0; i < 4; i++) for (let k = 0; k < 7; k++) { const h = w.hash(i, k, 3); put('fishbox', 39.42 + (h - 0.5) * 0.04, k * 0.262, -77.6 + i * 1.07, PI / 2 + (w.hash(i, k, 4) - 0.5) * 0.08 + (h < 0.5 ? PI : 0)); } });   // empties by the wall
  if (w.props.has('evaporator')) {                                             // what makes it a cold store: unit coolers under the ceiling, strips in the dock door, saw, scale and the last catch
    for (const x of [22, 30, 36.4]) w.props.add('evaporator', x, H - 0.02, -85.35, 0); plasticStrips(w, 3.36, -68.22, [[26.52, 27.56, 3.22], [27.56, 29.42, 1.02], [29.42, 30.48, 3.14]]);      /* down to the floor at the sides; where the forklift goes they hang in shreds */ w.props.add('stripcurtain', 21.72, 2.2, -85.78, 0, { s: [0.24, 0.93, 1.6] });
    w.solid('bandsaw', 39.05, 0.04, -82.4, -PI / 2); w.solid('platscale', 31.9, 0.04, -77, PI / 2, { dye: 1, tint: '#8f8a78' });
    if (w.props.has('pallet')) { w.solid('pallet', 36.6, 0.04, -84.2, 0, {}, true); for (const [i, z] of [-84.62, -84.2, -83.78].entries()) w.solid('tuna', 36.6 + (i % 2) * 0.05, 0.18, z, i === 1 ? PI : 0, {}, true); }
    for (const z of [-79.2, -78.8]) w.props.add('tuna', 34.4 + (z + 79) * 0.15, 0.852, z, 0.03);
  } w.C(19.2, 0, -70.2, 1.2, 1.0, 1.6, 'paint', { color: '#3a6a8a', surface: 'metal' });
  T.fishbox(26.5, -82.6, 5); T.fishbox(27.7, -82.6, 4); T.fishbox(30.5, -84.6, 5); coldStock(w, H);
  w.lootAt('crate', 19.2, 0, -84.4); w.lootAt('jacket', 22, 0.85, -79); w.lootAt('toolbox', 34.5, 0.85, -74); w.lootAt('medcase', 38.6, 0, -71.2); w.lootAt('crate', 24.4, 0, -69.4, 0.3);
  // machine room
  w.fit('genset', 1, 20.4, 0, -96, 2.2, 2.2, 5, 'metal'); K.cyl(23.6, 0, -98.6, 0.6, 2.6, '#5a7a8a', { seg: 10 }); w.C(23.6, 0, -98.6, 1.1, 2.6, 1.1, 'metal', { visible: false });
  for (const y of [3.4, 3.8]) K.bar([18.1, y, -88], [25.9, y, -88], 0.16, '#5a7a8a');
  w.lootAt('toolbox', 25, 0, -92.4, PI / 2); w.lootAt('crate', 24.6, 0, -87.4);
  // freezer room (keycard)
  addLockedRoom(w, {
    id: 'hb_freezer', name: '冷凍室', key: 'kc_hb_cold',
    x0: 26, z0: -100, x1: 40, z1: -86, y0: 0, h: H, t: 0.3, walls: 'sw', roof: false, floor: false, mat: 'hb_corr',
    door: { side: 's', at: 32.5, w: 1.4, h: 2.2, color: '#b8c4c8' },
    loot: [   // tier 1 (青): medicine + a little cash
      { type: 'medcase', table: 'lk_cache', x: 27.2, z: -98.8 }, { type: 'medcase', table: 'lk_cache', x: 28.4, z: -98.8 },
      { type: 'crate', table: 'lk_cache', x: 27.4, z: -90.4, rot: 0.3 }, { type: 'weaponbox', x: 33, z: -99.1 },
      { type: 'safe', x: 39.0, z: -99.0, rot: -PI / 2 }, { type: 'crate', x: 38.8, z: -90, rot: PI / 2 },
    ],
    props: () => {
      // frozen tuna on racks, hanging rails, frost-blue strip lights
      for (const z of [-96.5, -93.5]) { w.B(29.6, 0.5, z - 0.5, 36.4, 0.58, z + 0.5, 'metal'); for (const x of [29.7, 36.3]) w.C(x, 0, z, 0.1, 0.5, 1.0, 'metal', NC); for (let i = 0; i < 5; i++) { if (w.props.has('tuna')) for (const q of [-0.22, 0.22]) w.props.add('tuna', 30.35 + i * 1.33, 0.585, z + q, (q < 0) === (i % 2 > 0) ? 0 : PI, { s: 0.95 }); else K.cyl(30 + i * 1.3, 0.86, z, 0.26, 1.15, '#c8d6de', { axis: 'x', seg: 8, rTop: 0.08 }); } w.B(29.6, 0.58, z - 0.5, 36.4, 1.15, z + 0.5, 'metal', { visible: false, surface: 'flesh' }); }
      for (const x of [28, 32.5, 37]) { K.bar([x, H - 0.5, -99.6], [x, H - 0.5, -86.4], 0.08, '#8a9a9f'); for (const z of [-98.6, -93, -87.4]) K.bar([x, H - 0.5, z], [x, H, z], 0.03, '#8a9a9f'); }
      for (const x of [30, 35]) K.glowBox(x - 0.6, H - 0.12, -93.2, x + 0.6, H - 0.06, -92.9, '#b8e0ff');
      w.B(26.2, 0.02, -99.8, 39.8, 0.05, -86.2, 'paint', { collide: false, color: '#c4d2d8' });   // frosted floor
    },
  });
  (w.rooms ||= []).push({ x0: 26, z0: -100, x1: 40, z1: -86, y0: 0, h: H });
}

// ------------------------------------------------------------ container terminal (north-east)
function terminal(w, K, T) {
  // stacks: rows are pairs of 40-ft slots side by side; heights per [row][slot] (0 = empty). Block A x 48…73, block B x 80…105.
  const rowsZ = [-106, -96, -86, -76], PAIR = 2.7;
  const HA = [[[3, 2], [2, 3]], [[2, 0], [3, 1]], [[1, 2], [2, 2]], [[2, 1], [0, 2]]];
  const HB = [[[2, 3], [3, 3]], [[1, 2], [0, 2]], [[3, 0], [2, 1]], [[1, 1], [2, 3]]];
  rowsZ.forEach((z, r) => {
    for (const [bx, Hs] of [[48.4, HA], [80.4, HB]]) for (let p = 0; p < 2; p++) for (let s = 0; s < 2; s++) {
      const n = Hs[r][p][s]; if (!n) continue;
      T.stack(bx + 6.1 + s * 12.5, z + p * PAIR, 'x', 12.19, n, r * 5 + p * 3 + s * 7);
    }
  });
  // climbing route onto block A row 3 (1-high → 2-high): crates as steps
  T.crate(47.4, -86, 1.3, 1.3); T.crate(47.4, -84.6, 1.3, 0.65);
  w.C(56, 2.6, -86, 1.3, 1.3, 1.3, 'wood'); w.C(57.2, 2.6, -86, 1.0, 0.65, 1.0, 'wood');
  w.lootAt('weaponbox', 66, 5.2, -83.3); w.lootAt('crate', 52, 2.6, -86.2); w.lootAt('military', 98, 2.6, -73.3, PI / 2);
  // open containers at ground level with loot
  w.container(77, -66, 'z', 6.06, '#7a3b2e', 0, true); w.lootAt('crate', 77, 0.06, -67.6); w.lootAt('toolbox', 76.6, 0.06, -65.4);
  w.container(110, -84, 'z', 12.19, '#2f5d7a', 0, true); w.lootAt('military', 110, 0.06, -87); w.lootAt('crate', 110.2, 0.06, -83);
  w.container(60, -64, 'x', 12.19, '#3d6b4a', 0, true); w.lootAt('weaponbox', 57, 0.06, -64); w.lootAt('crate', 61.4, 0.06, -63.8);
  // staging area: chassis, reach stacker, light masts, jersey barriers
  w.vehicle(92, -62, PI / 2, 'truck'); w.vehicle(50, -56, 0, 'forklift'); w.vehicle(104, -58, 0, 'forklift');
  T.stack(86, -54, 'x', 6.06, 1, 4); T.stack(70, -55, 'x', 6.06, 2, 6);
  for (const [x, z] of [[46, -72], [77, -91], [77, -109], [108, -66], [46, -110]]) { K.cyl(x, 0, z, 0.22, 18, '#5a5e60', { seg: 6, rTop: 0.12 }); w.C(x, 0, z, 0.5, 2.4, 0.5, 'metal', { visible: false, noNav: true }); K.bar([x - 1.4, 18, z], [x + 1.4, 18, z], 0.3, '#3a3d40'); if (!w.props.on || [46, 108].includes(x) || z === -109) nightBox(w, x - 1.3, 17.7, z - 0.2, x + 1.3, 17.85, z + 0.2); }
  for (const [x, z] of [[76, -60], [78.6, -60], [64, -50.4], [98, -50.4]]) w.C(x, 0, z, 2.4, 0.85, 0.6, 'concreteDark');
  T.drum(107, -100); T.drum(107.8, -100.6, '#6a3a2a'); T.crate(45.4, -100, 1.2); T.crate(112, -72, 1.2); T.crate(112, -70.8, 1.0, 0.7);
  w.lootAt('jacket', 76, 0.85, -60); w.lootAt('crate', 113, 0, -96, 0.5); w.lootAt('toolbox', 45.4, 1.2, -100);
  // gate house + barrier at the east gate
  T.bld({ x0: 108, z0: -52, x1: 114, z1: -46, h: 2.8, color: '#9aa39c', doors: { w: [{ at: -48.5 }] }, wins: { s: [{ at: 111, w: 3 }], e: [{ at: -49, w: 2 }] }, roofColor: '#5a5f62' });
  T.table(112.6, -50.6, 1.0, 2.0); w.lootAt('filing', 113.2, 0, -47.2, -PI / 2); w.lootAt('jacket', 112.6, 0.8, -50.6); w.lootAt('computer', 112.6, 0.8, -49.6);
  K.sign('灰浦コンテナ埠頭', 111, 3.3, -45.8, 's', 5.6, 0.8, { bg: '#1d4a7a', sub: 'CONTAINER TERMINAL GATE' });
  K.bar([116, 1.0, -44.7], [116, 7.6, -41.8], 0.12, '#d8d0b0'); K.cyl(116, 0, -44.8, 0.14, 1.1, '#c8a020', { seg: 6 }); w.C(116, 0, -44.8, 0.4, 1.1, 0.4, 'metal', { visible: false });
}

// ------------------------------------------------------------ gantry cranes on the main quay (A: climbable)
function cranes(w, K, T) {
  const Y = 14.4, steel = w.props.on ? '#80503e' : '#b0562a', dark = '#3a3d40';
  const crane = (cx, climb) => {
    const lx = [cx - 6.4, cx + 6.4], lz = [-4, 7.4];
    for (const x of lx) for (const z of lz) { w.C(x, 0, z, 1.0, Y - 0.3, 1.0, 'paint', { color: steel, surface: 'metal' }); w.C(x, 0, z, 1.5, 0.5, 2.6, 'paint', { color: dark, surface: 'metal' }); }
    for (const x of lx) { K.bar([x, 6, -4], [x, 6, 7.4], 0.5, steel); K.bar([x, 0.6, -4], [x, 6, 7.4], 0.22, steel); K.bar([x, 6, -4], [x, Y - 0.6, 7.4], 0.22, steel); }
    for (const z of lz) { K.bar([lx[0], 10.5, z], [lx[1], 10.5, z], 0.5, steel); K.bar([lx[0], 10.5, z], [cx, Y - 0.5, z], 0.2, steel); K.bar([lx[1], 10.5, z], [cx, Y - 0.5, z], 0.2, steel); }
    // machinery deck + house
    w.B(cx - 6.9, Y - 0.3, -4.6, cx + 6.9, Y, 8, 'paint', { color: steel, surface: 'metal' });
    w.B(cx - 4, Y, -3.4, cx + 4, Y + 3.2, 3, 'hb_corr', { color: '#c9c2a8' });
    w.B(cx - 4.2, Y + 3.2, -3.6, cx + 4.2, Y + 3.4, 3.2, 'paint', { color: dark, surface: 'metal' });
    K.sign(climb ? '1号機' : '2号機', cx, Y + 2.2, 3.0, 's', 3.2, 0.6, { bg: '#c9c2a8', fg: '#8a2a1e' });
    // boom: girder out over the ship (walkway on crane A), back-reach, apex frame + stays
    const by = Y + 3.6, tipZ = climb ? 24 : 15, tipY = climb ? by : by + 13;
    for (const dx of [-1.1, 1.1]) { K.bar([cx + dx, by, -12], [cx + dx, by, 8], 0.4, steel); K.bar([cx + dx, by, 8], [cx + dx, tipY, tipZ], 0.4, steel); }
    for (let z = -12; z < 8; z += 2.5) K.bar([cx - 1.1, by, z], [cx + 1.1, by, z + 2.5], 0.12, steel);
    w.B(cx - 2, by - 1.2, -12.5, cx + 2, by + 1.4, -9.5, 'paint', { color: dark, surface: 'metal' });   // counterweight
    for (const dx of [-1.6, 1.6]) { K.bar([cx + dx, Y + 3.4, 2], [cx, Y + 13, 4], 0.3, steel); K.bar([cx + dx, Y + 3.4, -3], [cx, Y + 13, 4], 0.3, steel); }
    K.bar([cx, Y + 13, 4], [cx, tipY + 0.2, tipZ - 0.5], 0.08, '#1c1c1c'); K.bar([cx, Y + 13, 4], [cx, by + 0.2, -11], 0.08, '#1c1c1c');
    K.glowBox(cx - 0.12, Y + 13.1, 3.88, cx + 0.12, Y + 13.35, 4.12, '#ff3020');
    if (climb) {
      // boom walkway (collision) with rails, trolley and a container hanging over the aft hatch
      w.B(cx - 0.75, Y - 0.3, 8, cx + 0.75, Y, 24, 'metal');
      T.rail(cx - 0.75, 8, cx - 0.75, 24, Y); T.rail(cx + 0.75, 8, cx + 0.75, 24, Y); T.rail(cx - 0.75, 24, cx + 0.75, 24, Y);
      for (let z = 8; z < 24; z += 2.6) K.bar([cx - 1.1, by, z], [cx + 1.1, by, z + 2.6], 0.12, steel);
      for (const z of [10, 16, 22]) for (const dx of [-0.75, 0.75]) K.bar([cx + dx, Y, z], [cx + dx * 1.45, by, z], 0.08, steel);
      w.B(cx - 1.5, by - 1.0, 14.5, cx + 1.5, by - 0.4, 18.5, 'paint', { color: dark, collide: false });
      for (const [dx, dz] of [[-1, -1.5], [1, -1.5], [-1, 1.5], [1, 1.5]]) K.bar([cx + dx, by - 1, 16.5 + dz], [cx + dx * 2.6, 10.6, 16.5 + dz * 0.6], 0.04, '#1c1c1c');
      // (container itself: see harbor-ship.js — it hangs above the hatch)
      // stair tower on the land side: three flights between two lanes
      const zA = -5.3, zB = -6.7, xE = cx + 3.2, xW = cx - 3.2;
      w.stairs(xE, zA, 'w', 1.3, 4.8, 0, 'metal'); w.B(xW - 1.4, 4.55, zB - 0.7, xW, 4.8, zA + 0.7, 'metal');
      w.stairs(xW, zB, 'e', 1.3, 4.8, 4.8, 'metal'); w.B(xE, 9.35, zB - 0.7, xE + 1.4, 9.6, zA + 0.7, 'metal');
      w.stairs(xE, zA, 'w', 1.3, 4.8, 9.6, 'metal'); w.B(xW - 1.4, Y - 0.25, zB - 0.7, xW, Y, zA + 0.7, 'metal');
      w.B(xW - 1.4, Y - 0.25, zA + 0.7, xW, Y, -4.6, 'metal');
      for (const [x, y] of [[xW - 1.4, 4.8], [xE + 1.4, 9.6], [xW - 1.4, Y]]) T.rail(x, zB - 0.7, x, zA + 0.7, y);
      T.rail(xW - 1.4, zB - 0.7, xE + 1.4, zB - 0.7, 4.8); T.rail(xW - 1.4, zB - 0.7, xE + 1.4, zB - 0.7, 9.6); T.rail(xW - 1.4, zB - 0.7, xW, zB - 0.7, Y);
      for (const x of [xW - 1.3, xE + 1.3]) for (const z of [zB - 0.6, zA + 0.6]) K.bar([x, 0, z], [x, Y, z], 0.14, steel);
      // deck rails (west / north / east edges; south edge open at the boom)
      T.rail(cx - 6.9, -4.6, cx - 6.9, 8, Y); T.rail(cx + 6.9, -4.6, cx + 6.9, 8, Y); T.rail(xW, -4.6, cx + 6.9, -4.6, Y);
      T.rail(cx - 6.9, 8, cx - 0.75, 8, Y); T.rail(cx + 0.75, 8, cx + 6.9, 8, Y);
      w.lootAt('weaponbox', cx + 5.4, Y, 5.6, PI / 2); w.lootAt('jacket', cx - 5.6, Y, 6.4); w.lootAt('toolbox', cx + 5.6, Y, -3.6);
    } else {
      for (let i = 0; i < 6; i++) { const t0 = i / 6, t1 = (i + 1) / 6; K.bar([cx - 1.1, by + (tipY - by) * t0, 8 + (tipZ - 8) * t0], [cx + 1.1, by + (tipY - by) * t1, 8 + (tipZ - 8) * t1], 0.12, steel); }
    }
  };
  crane(27, true); crane(47, false);
  // rails in the apron + apron clutter
  for (const z of [-4, 7.4]) w.B(-4, 0.02, z - 0.08, 72, 0.06, z + 0.08, 'metal', NC);
  T.stack(8, -9.5, 'x', 6.06, 2, 2); T.stack(-1.5, -14, 'z', 6.06, 1, 5); T.stack(58, -12, 'x', 12.19, 2, 8); T.stack(62, -9.2, 'x', 6.06, 1, 1);
  w.vehicle(38, -14, PI / 2, 'truck'); w.vehicle(13, 1.5, 0, 'forklift');
  for (const [x, z] of [[4, 4], [5.4, 4], [42.5, 2.5], [66, -2], [10, -18], [24, -13], [30.6, -13]]) T.crate(x, z, 1.2, 1.1);
  for (const [x, z] of [[22, 3.2], [50, -18], [70, 4]]) w.C(x, 0, z, 2.4, 0.85, 0.6, 'concreteDark');
  T.drum(54.6, 3.4, '#b0892e'); T.drum(55.4, 4.0); w.lootAt('crate', 5.4, 1.1, 4); w.lootAt('toolbox', 24, 1.1, -13); w.lootAt('jacket', 66, 1.1, -2); w.lootAt('crate', 60.4, 0, -6.4, 0.5);
}

// ------------------------------------------------------------ fish market hall
function market(w, K, T) {
  const x0 = -70, z0 = -28, x1 = -28, z1 = 2, H = 5.5, F2 = 3.4, col = '#aab4b0';
  // shell: north + west walls, partial east wall, open south side on columns
  w.wall('x', z0, x0 - 0.15, x1 + 0.15, 0, H, 0.3, 'hb_corr', [{ at: -55.5, w: 3, y0: 0, y1: 3 }, { at: -40.5, w: 3, y0: 0, y1: 3 }], { color: col });
  w.wall('z', x0, z0, z1, 0, H, 0.3, 'hb_corr', [{ at: -4.5, w: 2, y0: 0, y1: 2.2 }], { color: col });
  w.wall('z', x1, z0, z1, 0, H, 0.3, 'hb_corr', [{ at: -19.5, w: 5, y0: 0, y1: 3.6 }, { at: -6.5, w: 5, y0: 0, y1: 3.6 }], { color: col });
  w.B(x0, H - 1.2, z1 - 0.15, x1, H, z1 + 0.15, 'hb_corr', { color: col });                 // fascia over the open side
  for (let x = x0 + 6; x < x1; x += 6) { w.C(x, 0, z1, 0.4, H - 1.2, 0.4, 'concrete'); }
  for (const z of [-16, -7]) for (let x = -52; x < x1; x += 12) w.C(x, 0, z, 0.4, H, 0.4, 'concrete');
  w.B(x0, -0.02, z0, x1, 0.04, z1, w.props.on ? 'slab' : 'floor', NC);
  w.B(x0 - 0.5, H, z0 - 0.5, x1 + 0.5, H + 0.25, z1 + 1.2, 'hb_corr', { color: '#59605f' });
  K.gable(x0, z0, x1, z1 + 0.8, H + 0.25, 2.2, 'x', '#4f5655', col, 0.6);
  (w.rooms ||= []).push({ x0: -58, z0, x1, z1, y0: 0, h: H });
  K.sign('灰浦魚市場', -46, 4.9, z1 + 0.2, 's', 9, 1.1, { bg: '#1d4a7a', sub: 'HAIURA FISH MARKET' });
  K.sign('せり場', -40.5, 3.5, z0 - 0.18, 'n', 2.6, 0.5, { bg: '#e8e2d0', fg: '#a8281e' });
  // office block at the west end: ice room below, auction office above
  T.bld({ x0, z0, x1: -60, z1: -12, h: F2 - 0.25, color: '#b9c2c0', t: 0.25, floor: false, doors: { e: [{ at: -14.5 }] }, roofColor: '#7a807e' });
  T.bld({ x0, z0, x1: -60, z1: -12, y0: F2, h: H - F2, color: '#b9c2c0', t: 0.25, floor: false, slab: false, lamps: false, doors: { e: [{ at: -23.5, w: 1.6 }] }, wins: { e: [{ at: -15, w: 3, y0: 0.9, y1: 1.8 }], s: [{ at: -65, w: 4, y0: 0.9, y1: 1.8 }] } });
  (w.rooms ||= []).push({ x0, z0, x1: -60, z1: -12, y0: F2, h: H - F2 });
  w.B(-60, F2 - 0.25, -25.2, -58.3, F2, -21.8, 'metal'); w.stairs(-59.15, -17, 'n', 1.4, F2, 0, 'metal');
  T.rail(-58.3, -25.2, -58.3, -17, F2); T.rail(-60, -25.2, -58.3, -25.2, F2);
  // ice room: ice machine, bins, a hidden weapon case
  w.C(-68.4, 0, -25.6, 2.2, 2.4, 3.6, 'paint', { color: '#cfd8dc', surface: 'metal' }); for (const z of [-20, -17.6, -15.2]) { w.C(-68.6, 0, z, 1.6, 0.9, 1.6, 'paint', { color: '#3a6a8a', surface: 'metal' }); w.C(-68.6, 0.9, z, 1.4, 0.12, 1.4, 'paint', { collide: false, color: '#e8f0f4' }); }
  w.lootAt('weaponbox', -63, 0, -27.2); w.lootAt('crate', -64.2, 0, -13); w.lootAt('toolbox', -66, 0, -13);
  // auction office (2F)
  T.table(-67.6, -22, 1.2, 2.6, F2); T.table(-63, -14, 2.4, 1.0, F2); w.fit('cabinet', 1, -69.2, F2, -14.6, 0.6, 1.7, 3.2, 'paint', { color: '#5a6068' }, { rep: true });
  w.lootAt('safe', -69.2, F2, -27.2, PI / 2); w.lootAt('filing', -65.6, F2, -27.3); w.lootAt('computer', -67.6, F2 + 0.8, -22); w.lootAt('jacket', -63, F2 + 0.8, -14); w.lootAt('medcase', -61, F2, -27.2);
  // hall floor: stall tables in rows, fish boxes, tuna on pallets, auction platform, hand carts
  for (const z of [-22, -13, -4]) for (const x of [-55, -47, -39, -33.5]) {
    if (z === -22 && x === -55) continue;
    T.table(x, z, 3.4, 1.2, 0, 0.85, '#8a8f92'); T.fishbox(x - 1, z, 1, 0.85); T.fishbox(x + 0.6, z + 0.2, 2, 0.85);
  }
  for (const [x, z] of [[-51, -18], [-43, -9], [-36, -18], [-52, -1.5], [-31, 0.2], [-44, -25.6], [-34, -26]]) T.fishbox(x, z, 4);
  for (const [x, z] of [[-57, -8], [-57, -5.4]]) { w.C(x, 0, z, 2.4, 0.16, 1.2, 'wood', { noNav: true }); for (let i = 0; i < 2; i++) K.cyl(x - 1.0, 0.44, z - 0.3 + i * 0.6, 0.28, 2.0, '#4a5a66', { axis: 'x', seg: 8, rTop: 0.07 }); }
  w.B(-50, 0, -27.4, -45, 0.5, -25.2, 'wood'); w.C(-47.5, 0.5, -26.6, 0.8, 1.1, 0.6, 'wood');
  for (const [x, z, c] of [[-30.6, -13, '#3f5a70'], [-58.6, 0.4, '#8b7a42'], [-41, 0.6, '#3f5a70']]) { w.C(x, 0, z, 1.0, 0.95, 1.6, 'paint', { color: '#3d6b4a', surface: 'metal', visible: !w.props.on }); if (w.props.on) tub(w, x, z, 1.0, 1.6, 0.95, c); }
  w.lootAt('crate', -30.4, 0, -26.6); w.lootAt('jacket', -47, 0.85, -13); w.lootAt('jacket', -47.5, 0.5, -25.8); w.lootAt('crate', -57, 0, -1.4, 0.4); w.lootAt('toolbox', -33.5, 0.85, -4); w.lootAt('medcase', -39, 0.85, -22); w.lootAt('crate', -58.6, 0.95, 0.4);
  // quay in front: reefer truck, ice chest, crates, parked forklift
  w.vehicle(-62, 6.2, PI / 2, 'van'); w.vehicle(-36, 6, 0, 'forklift'); T.fishbox(-48, 5, 5); T.fishbox(-46.8, 5, 5); T.fishbox(-47.4, 6, 3); T.crate(-26, 5, 1.2); T.crate(-24.6, 5.4, 1.0, 0.7);
  // back yard (north): bins, pallets
  w.C(-66, 0, -31, 3.4, 1.5, 1.6, 'paint', { color: '#2a4a5a', surface: 'metal' }); w.C(-48, 0, -30.6, 1.2, 1.0, 1.2, 'wood'); w.C(-33, 0, -30.8, 2.4, 0.9, 1.2, 'wood');
  fishMarketWork(w, K);
}

// ------------------------------------------------------------ harbour office (east end of the quay)
function office(w, K, T) {
  const x0 = 74, z0 = -30, x1 = 90, z1 = -14;
  T.bld({ x0, z0, x1, z1, h: 3.4, color: '#b3aea0', doors: { n: [{ at: 81.5 }], s: [{ at: 85.5 }] }, wins: { n: [{ at: 77, w: 2 }, { at: 86.5, w: 2 }], s: [{ at: 78, w: 2.4 }], e: [{ at: -25, w: 2 }, { at: -18.5, w: 2 }], w: [{ at: -18, w: 2 }] }, roofColor: '#6a6a64' });
  w.wall('z', 82, -30, -22, 0, 3.4, 0.2, 'hb_wall', [{ at: -24.5, w: 2, y0: 0, y1: 2.2 }], { color: '#bdb8aa' });
  w.wall('x', -22, 74, 90, 0, 3.4, 0.2, 'hb_wall', [{ at: 78.5, w: 2, y0: 0, y1: 2.2 }, { at: 86.5, w: 2, y0: 0, y1: 2.2 }], { color: '#bdb8aa' });
  T.table(76, -26.6, 1.2, 2.4); T.table(88.6, -27, 1.2, 2.4); T.table(80, -16, 2.6, 1.0); w.fit('cabinet', 3, 89.4, 0, -17.6, 0.6, 1.8, 3.0, 'paint', { color: '#5a6068' }, { rep: true }); w.C(74.6, 0, -18.4, 0.6, 1.2, 2.0, 'wood');
  w.lootAt('computer', 76, 0.8, -26.6); w.lootAt('computer', 88.6, 0.8, -27.4); w.lootAt('filing', 75, 0, -23.2, PI / 2); w.lootAt('filing', 89.2, 0, -23, -PI / 2);
  if (w.props.has('berthboard')) { w.props.add('berthboard', 81.85, 1.17, -27.5, -PI / 2); T.table(78.7, -29.3, 1.5, 0.9); w.props.add('chartset', 78.7, 0.805, -29.3, 0); if (w.props.has('fieldradio')) w.props.add('fieldradio', 76.05, 0.805, -25.75, PI / 2 - 0.15); }   // the harbour master: who lies where, the chart, the radio
  w.lootAt('safe', 89.2, 0, -15, -PI / 2); w.lootAt('jacket', 80, 0.8, -16); w.lootAt('medcase', 74.9, 1.2, -18.4, PI / 2); w.lootAt('weaponbox', 84, 0, -29.2);
  K.sign('灰浦港湾事務所', 81.5, 2.95, z0 - 0.2, 'n', 5.4, 0.7, { bg: '#22405a', sub: 'HARBOUR MASTER' });
  K.cyl(88, 3.65, -28, 0.07, 7, '#8a8d8f', { seg: 5 }); K.bar([86.8, 9.4, -28], [89.2, 9.4, -28], 0.05, '#8a8d8f'); K.glowBox(87.9, 10.6, -28.1, 88.1, 10.8, -27.9, '#ff3020');
  w.vehicle(79, -8.5, PI / 2, 'car'); T.crate(91.2, -16, 1.2); T.drum(72.6, -20); T.drum(72.4, -18.9, '#6a3a2a');
  w.C(86, 0, -9.4, 2.4, 0.85, 0.6, 'concreteDark'); w.lootAt('crate', 72.6, 0, -15);
  // bonded store (保税庫, tier-2 keycard): annex on the west side
  addLockedRoom(w, {
    id: 'hb_bonded', name: '保税庫', key: 'kc_hb_bond',
    x0: 66, z0: -30, x1: 74, z1: -22, y0: 0, h: 3.4, t: 0.3, walls: 'nsw', mat: 'brick',
    door: { side: 's', at: 70.5, w: 1.3, h: 2.2, color: '#6a6048' },
    loot: [   // tier 2 (黄): seized contraband
      { type: 'safe', table: 'lk_safe', x: 66.8, z: -29.2, rot: PI / 2 }, { type: 'weaponbox', table: 'lk_weapons', x: 70.4, z: -29.3 },
      { type: 'military', table: 'lk_military', x: 73, z: -26, rot: PI / 2 }, { type: 'filing', x: 66.7, z: -24.2, rot: PI / 2 }, { type: 'crate', table: 'lk_cache', x: 72.8, z: -23.2 },
    ],
    props: () => { w.B(68.4, 0, -27.4, 71.6, 0.9, -26.4, 'wood'); w.B(66.14, 1.5, -27.8, 66.64, 1.56, -25.2, 'metal', NC); K.sign('税関 差押品', 70.5, 2.95, -21.82, 's', 2.6, 0.4, { bg: '#c8a020', fg: '#1a1a1a' }); },
  });
  (w.rooms ||= []).push({ x0: 66, z0: -30, x1: 74, z1: -22, y0: 0, h: 3.4 });
}

// ------------------------------------------------------------ east pier: fuel depot, pump house, work boat
function pier(w, K, T) {
  for (const [x, z, c] of [[108, 26, '#b9bdb6'], [108, 44, '#a9b0a8']]) {
    if (w.props.on) {   // welded shell in four strakes on a concrete ring, roof plates, rim angle, wind girder
      K.rod([x, 0.35, z], [x, 9, z], 6, 6, c, { mat: 'hull', caps: false, rings: 4 }); K.rod([x, 9, z], [x, 9.9, z], 6.02, 0.4, '#a3a69e', { mat: 'hull', rings: 3 }); K.rod([x, -0.1, z], [x, 0.35, z], 6.3, 6.22, '#6f6c64', { rings: 1 });
      for (const y of [2.5, 4.66, 6.8]) K.rod([x, y - 0.012, z], [x, y + 0.012, z], 6.012, 6.012, '#6a665c', { caps: false }); for (const [y, r, h] of [[8.95, 6.07, 0.09], [7.9, 6.16, 0.05]]) K.rod([x, y, z], [x, y + h, z], r, r, '#75776f');
      K.rod([x - 4.8, 0.9, z - 3.32], [x - 6.5, 0.9, z - 4.5], 0.34, 0.34, '#7d7f76'); K.rod([x - 6.42, 0.9, z - 4.44], [x - 6.5, 0.9, z - 4.5], 0.46, 0.46, '#5b5d57');   // manhole
    } else { K.cyl(x, 0, z, 6, 9, c, { seg: 18 }); K.cyl(x, 9, z, 6, 0.9, '#8e938c', { seg: 18, rTop: 0.4 }); }
    w.disc(x, z, 6, 0, 9);
    K.cyl(x, 5.4, z, 6.03, 0.5, w.props.on ? '#77382e' : '#8a2a1e', { seg: 18, caps: false });
    for (let i = 0; i < 14; i++) K.bar([x - 6.1, 0.3 + i * 0.6, z - 1.0 + i * 0.12], [x - 6.1, 0.3 + i * 0.6, z - 0.2 + i * 0.12], 0.06, '#5a5e60');
  }
  K.sign('火気厳禁', 101.95, 3.2, 26, 'w', 3.4, 0.6, { bg: '#f0ead0', fg: '#b8281e' });
  // pipe rack along the pier
  if (w.props.on) {   // two flanged pipes on portal frames, both going into the ground at the ends
    for (const [px, y, c, r] of [[99.86, 1.10, '#7d7b70', 0.11], [100.14, 1.10, '#6f6a4a', 0.085], [100, 1.52, '#6e4a3c', 0.075]]) {
      K.rod([px, y, 16], [px, y, 58], r, r, c); for (const z of [16, 58]) { K.rod([px, 0, z], [px, y, z], r, r, c); K.rod([px, y, z - r * 1.15], [px, y, z + r * 1.15], r * 1.12, r * 1.12, c); K.rod([px, 0, z], [px, 0.03, z], r * 2, r * 2, '#55554f'); }
      for (let z = 19; z < 58; z += 6) { for (const d of [-0.022, 0.006]) K.rod([px, y, z + d], [px, y, z + d + 0.018], r * 1.75, r * 1.75, '#5f5d54'); for (let i = 0; i < 6; i++) { const a = i * PI / 3 + 0.3; K.rod([px + Math.cos(a) * r * 1.45, y + Math.sin(a) * r * 1.45, z - 0.04], [px + Math.cos(a) * r * 1.45, y + Math.sin(a) * r * 1.45, z + 0.042], 0.011, 0.011, '#7a3f22'); } }
    }
    for (let z = 16.6; z <= 58; z += 5.9) {
      for (const px of [99.62, 100.38]) { K.bar([px, 0, z], [px, 1.7, z], 0.08, '#565a57'); K.bar([px - 0.11, 0.012, z], [px + 0.11, 0.012, z], 0.024, '#4a3a2e'); }
      for (const y of [0.955, 1.41]) K.bar([99.58, y, z], [100.42, y, z], 0.06, '#565a57'); K.bar([99.62, 0.12, z], [100.38, 0.86, z], 0.035, '#5b5e5a');
    }
    for (const z of [30, 46]) { K.rod([99.86, 1.10, z], [99.86, 1.36, z], 0.045, 0.045, '#5f5d54'); K.rod([99.86, 1.36, z], [99.86, 1.375, z], 0.13, 0.13, '#8a2a1e'); }   // hand wheels
  } else {
  for (const y of [1.1, 1.5]) K.bar([100, y, 16], [100, y, 58], 0.22, y > 1.2 ? '#7a8a5a' : '#8a8f92');
  for (let z = 16; z <= 58; z += 6) { K.bar([99.6, 0, z], [99.6, 1.7, z], 0.12, '#4a4d4f'); K.bar([100.4, 0, z], [100.4, 1.7, z], 0.12, '#4a4d4f'); }
  }
  for (const [a, b] of [[16, 34], [38, 58]]) { w.B(99.6, 0, a, 100.4, 1.7, b, 'metal', { visible: false, noBullet: true }); for (const [px, y, r] of w.props.on ? [[99.86, 1.10, 0.1], [100.14, 1.10, 0.08], [100, 1.52, 0.07]] : [[100, 1.1, 0.11], [100, 1.5, 0.11]]) w.B(px - r, y - r, a, px + r, y + r, b, 'metal', { visible: false }); }   // rounds pass between the pipes
  // pump house
  T.bld({ x0: 100, z0: 62, x1: 110, z1: 70, h: 3.0, mat: 'brick', doors: { w: [{ at: 66.5 }], n: [{ at: 106.5 }] }, wins: { s: [{ at: 105, w: 2 }] }, roofColor: '#5a5f62' });
  K.cyl(107.6, 0, 68, 0.7, 1.6, '#3a6a4a', { seg: 10 }); w.C(107.6, 0, 68, 1.3, 1.6, 1.3, 'metal', { visible: false }); w.C(102, 0, 68.9, 2.6, 0.9, 0.7, 'wood');
  w.lootAt('toolbox', 102, 0.9, 68.9); w.lootAt('crate', 108.6, 0, 63.2); w.lootAt('jacket', 101, 0, 63.4); w.lootAt('filing', 104, 0, 69.3);
  // containers, drums, the work boat at the pier tip (extract)
  T.stack(113, 76, 'z', 6.06, 2, 3); T.stack(100, 84, 'x', 6.06, 1, 7); w.container(114.6, 60, 'z', 6.06, '#6a6d70', 0, true); w.lootAt('military', 114.6, 0.06, 58.4); w.lootAt('crate', 114.4, 0.06, 61.4);
  for (const [x, z, c] of [[96, 74], [96.8, 74.6, '#6a3a2a'], [95.8, 75.4, '#b0892e'], [117, 18], [116.2, 18.8, '#6a3a2a']]) T.drum(x, z, c);
  T.crate(97, 46, 1.2); T.crate(97, 47.3, 1.2, 0.8); T.crate(116, 88, 1.3); w.C(104, 0, 92, 2.4, 0.85, 0.6, 'concreteDark'); w.C(110, 0, 90, 0.6, 0.85, 2.4, 'concreteDark');
  w.vehicle(96, 8, 0, 'truck'); w.lootAt('crate', 116, 1.3, 88); w.lootAt('medcase', 97, 1.2, 46); w.lootAt('weaponbox', 100, 2.6, 84);
  T.boat(106, 103.2, 'x', 12, WATER - 0.6, '#3a5a6a', true);
  K.bar([104, 0.4, 100], [104, WATER + 0.9, 102.4], 0.3, '#6a5a44'); K.bar([108, 0.4, 100], [108, WATER + 0.9, 102.4], 0.3, '#6a5a44');
}

// ------------------------------------------------------------ boat yard on the west shore
function boatYard(w, K, T) {
  // a trawler on blocks with scaffolding, boats on cradles, the shipwright's shed, winch house
  T.boat(-108, 30, 'z', 13, 1.0, '#e0dcd0', true);
  for (const dz of [-4, 0, 4]) w.C(-108, 0, 30 + dz, 3.2, 1.0, 0.5, 'wood');
  for (const z of [24.5, 35.5]) for (const x of [-110.9, -105.1]) { K.bar([x, 0, z], [x, 4.2, z], 0.08, '#7a7d7f'); }
  for (const x of [-110.9, -105.1]) { K.bar([x, 2.1, 24.5], [x, 2.1, 35.5], 0.06, '#7a7d7f'); K.bar([x, 4.2, 24.5], [x, 4.2, 35.5], 0.06, '#7a7d7f'); }
  T.bld({ x0: -119, z0: 42, x1: -107, z1: 54, h: 3.6, mat: 'hb_corr', color: '#8a7f6a', roof: 'gable', ridge: 'z', roofColor: '#4a4540', slabMat: 'wood', floorMat: 'concreteDark', doors: { e: [{ at: 48.5, w: 4, h: 3 }], s: [{ at: -112.5 }] }, wins: { n: [{ at: -113, w: 2 }] } });
  w.B(-118.6, 0, 43, -117.6, 0.9, 50, 'wood'); T.boat(-112, 45.6, 'x', 6, 0.5, '#c9b89a'); for (const dx of [-1.6, 1.6]) w.C(-112 + dx, 0, 45.6, 0.3, 0.5, 2.0, 'wood');
  w.lootAt('toolbox', -118.1, 0.9, 44.4, PI / 2); w.lootAt('toolbox', -118.1, 0.9, 48); w.lootAt('crate', -108.4, 0, 52.6); w.lootAt('jacket', -118.1, 0.9, 46.2, PI / 2); w.lootAt('weaponbox', -113, 0, 52.9);
  K.sign('灰浦造船', -106.82, 3.2, 48.5, 'e', 4.0, 0.6, { bg: '#d8d0b8', fg: '#2a3a4a' });
  T.boat(-103, 66, 'x', 7, 0.5, '#b8c4cc'); for (const dx of [-2, 2]) w.C(-103 + dx, 0, 66, 0.3, 0.5, 2.2, 'wood');
  T.boat(-112, 80, 'x', 8, 0.5, '#d4c8b0'); for (const dx of [-2.2, 2.2]) w.C(-112 + dx, 0, 80, 0.3, 0.5, 2.4, 'wood');
  // winch house at the head of the slipway + cable
  w.C(-88, 0, 5.5, 3.0, 2.4, 2.4, 'hb_corr', { color: '#6a6f5a' }); K.cyl(-88, 0.5, 7.1, 0.5, 1.6, '#3a3d40', { axis: 'x', seg: 10 }); K.bar([-88, 0.9, 7.6], [-88, basinH(-88, 24) + 0.5, 23], 0.05, '#1c1c1c');
  T.boat(-88, 20.5, 'z', 7, harborHeight(-88, 20.5) + 0.05, '#c6ccd0');
  for (const [x, z, c] of [[-100, 14], [-99.2, 14.8, '#6a3a2a'], [-116, 24, '#b0892e'], [-98.6, 56]]) T.drum(x, z, c);
  T.crate(-101, 42, 1.2); T.crate(-101, 43.3, 1.0, 0.7); T.crate(-117, 62, 1.3); w.C(-104, 0, 88, 2.4, 0.85, 0.6, 'concreteDark'); w.C(-100, 0, 76, 0.6, 0.85, 2.4, 'concreteDark');
  if (w.props.on) {   // boats hauled up beside the coast road, and what the co-op keeps in its lane
    T.boat(-84, -27, 'x', 7, 0.5, '#b9c2bf'); for (const dx of [-2, 2]) w.C(-84 + dx, 0, -27, 0.3, 0.5, 2.2, 'wood'); T.boat(-92.5, -22, 'x', 6, 0.5, '#9db0b4'); for (const dx of [-1.6, 1.6]) w.C(-92.5 + dx, 0, -22, 0.3, 0.5, 2.0, 'wood');
    T.fishbox(-46.75, -75.6, 5); T.fishbox(-46.75, -76.7, 3); T.drum(-46.6, -64.0, '#3a5a6a'); T.drum(-46.65, -64.8, '#6a3a2a');
  }
  w.vehicle(-114, 12, PI / 2, 'car'); w.lootAt('crate', -117, 1.3, 62); w.lootAt('jacket', -101, 1.2, 42); w.lootAt('crate', -116, 0, 92, 0.4);
  // timber stacks
  for (const [x, z] of [[-102, 22], [-117, 70]]) for (let i = 0; i < 3; i++) {
    w.C(x, i * 0.3, z, 1.2 - i * 0.1, 0.3, 4.2, 'wood', { visible: !w.props.on }); if (!w.props.on) continue;
    // sawn planks for the shipwright: two courses to a step, laths between them, ends that do not line up, gone grey in the weather
    const W2 = 1.2 - i * 0.1, n = 5, bw = W2 / n;
    for (const c of [0, 1]) {
      for (const lz of [-1.75, -0.6, 0.6, 1.75]) w.C(x, i * 0.3 + c * 0.15, z + lz, W2 - 0.02, 0.035, 0.05, 'board', { collide: false, color: '#6d675c' });
      for (let k = 0; k < n; k++) { const h = w.hash(x + k, z + c, i), g = 0.8 + 0.4 * w.hash(k, z, i * 2 + c), L = 4.2 - 0.34 * h, v = (q) => Math.round(q * g).toString(16).padStart(2, '0'); w.C(x - W2 / 2 + bw * (k + 0.5), i * 0.3 + c * 0.15 + 0.035, z + (h - 0.5) * (4.2 - L), bw - 0.012, 0.113, L, 'paint', { collide: false, color: `#${v(134)}${v(125)}${v(109)}` });
        const X0 = x - W2 / 2 + bw * (k + 0.5), Y0 = i * 0.3 + c * 0.15 + 0.035, Z0 = z + (h - 0.5) * (4.2 - L), hw = (bw - 0.012) / 2;      // the grain runs the length of the plank: a few long streaks on the sides one sees
        for (let q = 0; q < 3; q++) { const t = w.hash(x + q, z + k, i * 2 + c), l = L * (0.45 + 0.5 * t), zz = Z0 + (L - l) / 2 * (w.hash(q, k, c + i) * 2 - 1) * 0.96, P = { collide: false, color: t < 0.6 ? `#${v(96)}${v(87)}${v(74)}` : `#${v(158)}${v(149)}${v(131)}` };
          if (k === 0 || k === n - 1) w.C(X0 + (k ? 1 : -1) * hw, Y0 + 0.018 + q * 0.033 + t * 0.010, zz, 0.003, 0.004 + 0.005 * t, l, 'paint', P); if (c && (i === 2 || k === 0 || k === n - 1)) w.C(X0 + (q - 1) * hw * 0.62 + (t - 0.5) * 0.03, Y0 + 0.1125, zz, 0.005 + 0.006 * t, 0.002, l, 'paint', P); }
        for (const s of [-1, 1]) { const zz = z + (h - 0.5) * (4.2 - L) + s * L / 2, X = x - W2 / 2 + bw * (k + 0.5), Y = i * 0.3 + c * 0.15 + 0.035; w.C(X, Y + 0.003, zz, bw - 0.018, 0.107, 0.006, 'paint', { collide: false, color: `#${v(150)}${v(132)}${v(104)}` }); w.C(X + (h - 0.5) * 0.05, Y + 0.012, zz, bw * 0.62, 0.066, 0.010, 'paint', { collide: false, color: `#${v(122)}${v(102)}${v(76)}` }); w.C(X + (h - 0.5) * 0.05, Y + 0.016, zz, bw * 0.30, 0.034, 0.014, 'paint', { collide: false, color: `#${v(96)}${v(78)}${v(58)}` }); } }
    }
  }
}

// ------------------------------------------------------------ breakwater + lighthouse
function breakwater(w, K, T, rt) {
  // seaward parapet + tetrapods beyond it
  w.B(-128, 0, 99.4, 74.6, 1.3, 100, 'concrete', { uvs: 0.3 });
  const Rn = mulberry32(6061);
  for (let x = -122; x < 80; x += 2.6) for (let r = 0; r < 2; r++) K.tetrapod(x + Rn() * 1.2, -1.4 + r * -0.9 + Rn() * 0.5, 101.6 + r * 2.2 + Rn(), 1.5 + Rn() * 0.4, Rn() * 6);
  for (let z = 85; z < 100; z += 2.6) K.tetrapod(76.4 + Rn(), -1.6 + Rn() * 0.5, z + Rn(), 1.6, Rn() * 6);
  // clutter on the mole: huts, crates, fishing gear
  T.bld({ x0: -8, z0: 95, x1: -2, z1: 99.3, h: 2.6, mat: 'concrete', doors: { e: [{ at: 97, w: 1.6 }] }, wins: { n: [{ at: -5, w: 1.6 }] }, roofColor: '#6a6a66', lamps: false });   // against the parapet: the mole stays passable (3 m)
  w.lootAt('crate', -6.8, 0, 98.3); w.lootAt('jacket', -6.6, 0, 96); w.lootAt('toolbox', -3.4, 0, 98.5);
  for (const [x, z] of [[-70, 97.6], [-46, 92], [22, 97.8], [44, 92.2]]) w.C(x, 0, z, 2.4, 0.85, 0.6, 'concreteDark');
  for (const [x, z] of [[-84, 97], [-28, 97.4], [10, 92.4], [52, 97.4]]) T.crate(x, z, 1.2);
  T.fishbox(-54, 97.8, 3); T.fishbox(32, 92, 3); T.drum(-20, 98.2); T.drum(50, 91.6, '#6a3a2a');
  w.lootAt('crate', -84, 1.2, 97); w.lootAt('jacket', 10, 1.2, 92.4); w.lootAt('crate', 36, 0, 98, 0.5);
  // ---- lighthouse: square tower 6 × 6, five flights up to the gallery (y 12)
  const x0 = 63, x1 = 69, z0 = 87, z1 = 93, G = 12, T_ = 0.4, white = '#e4e2da';
  const ix0 = x0 + 0.2, ix1 = x1 - 0.2, iz0 = z0 + 0.2, iz1 = z1 - 0.2;
  const slit = (at, y) => ({ at, w: 0.7, y0: y, y1: y + 1.3 });
  w.wall('x', z0, x0 - 0.2, x1 + 0.2, 0, G, T_, 'hb_wall', [slit(66, 4.6), slit(66, 9.2)], { color: white });
  w.wall('x', z1, x0 - 0.2, x1 + 0.2, 0, G, T_, 'hb_wall', [{ at: 67.5, w: 1.6, y0: 0, y1: 2.2 }, slit(65.2, 2.6), slit(65.2, 7.2)], { color: white });   // door: south side, onto the foot of the first flight
  w.wall('z', x0, z0 + 0.2, z1 - 0.2, 0, G, T_, 'hb_wall', [slit(90, 3.4)], { color: white });
  w.wall('z', x1, z0 + 0.2, z1 - 0.2, 0, G, T_, 'hb_wall', [slit(90, 5.6)], { color: white });
  w.B(x0 + 0.2, -0.02, z0 + 0.2, x1 - 0.2, 0.04, z1 - 0.2, 'concreteDark', NC);
  for (const y of [3.4, 7.0, 10.4]) w.B(x0 - 0.22, y, z0 - 0.22, x1 + 0.22, y + 0.7, z1 + 0.22, 'paint', { collide: false, color: w.props.on ? '#93453a' : '#b8281e' });   // red bands (visual skin)
  // flights: west lane climbs north, east lane climbs south; landings at the ends
  const RISE = 2.4, LW = 1.3, run = 3.2;                         // 10 steps × 0.32
  const zS = iz1 - 1.2, zN = iz0 + 1.2;                         // flight ends (landing depth 1.2)
  for (let f = 0; f < 5; f++) {
    const y = f * RISE, west = f % 2 === 0;
    if (west) { w.stairs(ix0 + LW / 2, zS, 'n', LW, RISE, y, 'concrete'); w.B(ix0, y + RISE - 0.15, iz0, ix1, y + RISE, zN, 'concrete'); }
    else { w.stairs(ix1 - LW / 2, zN, 's', LW, RISE, y, 'concrete'); w.B(ix0, y + RISE - 0.15, zS, ix1, y + RISE, iz1, 'concrete'); }
  }
  w.B(ix0 + LW, 0, zN, ix1 - LW, G - 0.15, zS, 'hb_wall', { color: white });   // solid core between the two stair lanes (no open well)
  // gallery floor (hole over the last flight) + lantern room walls with doors on all four sides
  w.B(ix0 + LW, G - 0.15, zN, ix1, G, iz1, 'concrete'); w.B(ix0, G - 0.15, zS + 0.0, ix0 + LW, G, iz1, 'concrete');
  T.rail(ix0 + LW, zN, ix0 + LW, zS, G, 0.9);
  const g0 = x0 - 1.5, g1 = x1 + 1.5, h0 = z0 - 1.5, h1 = z1 + 1.5;
  for (const q of minus({ x0: g0, z0: h0, x1: g1, z1: h1 }, { x0: x0 - 0.2, z0: z0 - 0.2, x1: x1 + 0.2, z1: z1 + 0.2 })) w.B(q.x0, G - 0.25, q.z0, q.x1, G, q.z1, 'concrete');
  T.rail(g0, h0, g1, h0, G); T.rail(g0, h1, g1, h1, G); T.rail(g0, h0, g0, h1, G); T.rail(g1, h0, g1, h1, G);
  const dr = (at) => ({ at, w: 1.4, y0: 0, y1: 2.1 });
  w.wall('x', z0, x0 - 0.2, x1 + 0.2, G, 2.5, T_, 'hb_wall', [dr(66.6)], { color: white });
  w.wall('x', z1, x0 - 0.2, x1 + 0.2, G, 2.5, T_, 'hb_wall', [dr(66.6)], { color: white });
  w.wall('z', x0, z0 + 0.2, z1 - 0.2, G, 2.5, T_, 'hb_wall', [dr(91.2)], { color: white });
  w.wall('z', x1, z0 + 0.2, z1 - 0.2, G, 2.5, T_, 'hb_wall', [dr(90)], { color: white });
  w.B(x0 - 0.6, G + 2.5, z0 - 0.6, x1 + 0.6, G + 2.8, z1 + 0.6, 'concrete');
  // lantern: glazed drum, cap, vane (visual) + the rotating lamp
  K.cyl(66, G + 2.8, 90, 1.9, 0.5, '#3a3d40', { seg: 12 }); K.cyl(66, G + 3.3, 90, 1.7, 2.2, '#9fc0c8', { seg: 12, caps: false });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; K.bar([66 + Math.cos(a) * 1.72, G + 3.3, 90 + Math.sin(a) * 1.72], [66 + Math.cos(a) * 1.72, G + 5.5, 90 + Math.sin(a) * 1.72], 0.08, '#2a2c2e'); }
  K.cyl(66, G + 5.5, 90, 2.1, 1.5, w.props.on ? '#93453a' : '#b8281e', { seg: 12, rTop: 0.2 }); K.cyl(66, G + 7.0, 90, 0.06, 1.4, '#2a2c2e', { seg: 5 });
  w.C(66, G + 2.8, 90, 3.0, 4.2, 3.0, 'metal', { visible: false });
  {
    const grp = new THREE.Group(); grp.position.set(66, G + 4.4, 90);
    const mats = [];
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color('#fff2c8').multiplyScalar(6), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
    core.scale.setScalar(8); core.material.userData.o = 1; mats.push(core.material); grp.add(core);
    for (const s of [1, -1]) {   // a shaft of lit haze: brightest along its axis and at the lens, no edge and no end
      const geo = new THREE.ConeGeometry(6.5, 120, 40, 1, true); geo.translate(0, -60, 0); geo.rotateZ(s * PI / 2);
      const mt = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uO: { value: 0 } },
        vertexShader: 'varying vec3 vN, vV; varying float vT; void main(){ vec4 p = modelViewMatrix * vec4( position, 1.0 ); vN = normalMatrix * normal; vV = - p.xyz; vT = abs( position.x ) / 120.0; gl_Position = projectionMatrix * p; }',
        fragmentShader: 'uniform float uO; varying vec3 vN, vV; varying float vT; void main(){ float a = abs( dot( normalize( vN ), normalize( vV ) ) ); gl_FragColor = vec4( vec3( 1.0, 0.92, 0.72 ) * uO * pow( a, 2.2 ) * pow( 1.0 - vT, 2.4 ) / ( 0.12 + vT * 1.4 ), 1.0 ); }' });
      mt.userData.o = 0.012; mats.push(mt);
      const m = new THREE.Mesh(geo, mt); m.renderOrder = 4; m.onBeforeRender = () => { mt.uniforms.uO.value = mt.opacity; mt.uniformsNeedUpdate = true; }; grp.add(m);
    }
    grp.userData.mats = mats;
    w.objects.add(grp); rt.beam = grp;
  }
  K.sign('灰浦港南防波堤灯台', 62.75, 2.9, 90.5, 'w', 3.4, 0.45, { bg: '#e4e2da', fg: '#22405a' });
  w.lootAt('crate', 67.8, 0, 87.9); w.lootAt('jacket', 68, 0, 92.2); w.lootAt('weaponbox', 68.4, G, 92.2, PI / 2); w.lootAt('medcase', 64.2, G, 88.0);
  // keeper's store + the smuggler's skiff below the head (paid extract)
  w.C(60.4, 0, 97.6, 3.0, 2.3, 2.4, 'concrete'); T.crate(71.6, 86.4, 1.2); T.drum(72.6, 92); w.lootAt('toolbox', 71.6, 1.2, 86.4);
  T.boat(79.5, 96, 'z', 7, WATER - 0.45, '#2a3a44');
  K.bar([74.6, 0.3, 96.5], [77.6, WATER + 0.7, 96.2], 0.25, '#6a5a44');
}

// ------------------------------------------------------------ the tidal flat
function flats(w, K, T) {
  const at = (x, z) => basinH(x, z);
  // beached boats (some with cabins) — cover on the open mud
  T.boat(-56, 30, 'x', 9, at(-56, 30) - 0.15, '#d6d2c6', true);
  T.boat(-28, 44, 'z', 7, at(-28, 44) - 0.2, '#9fb4bc');
  T.boat(-4, 62, 'x', 11, at(-4, 62) - 0.2, '#c8c0a8', true);
  T.boat(34, 50, 'z', 8, at(34, 50) - 0.25, '#b8c4cc');
  T.boat(-70, 62, 'x', 8, at(-70, 62) - 0.15, '#cfd4cc', true);
  T.boat(62, 72, 'x', 10, at(62, 72) - 0.3, '#3a5a6a', true);
  T.boat(10, 34, 'x', 6, at(10, 34) - 0.2, '#d8d6cc');
  T.boat(-40, 76, 'x', 7, at(-40, 76) - 0.2, '#c6ccd0');
  // the wreck of a steel lighter (barge) in the middle: walk-in cover, loot
  {
    const x0 = 16, z0 = 66, x1 = 34, z1 = 73, y = at(25, 70) - 0.2;
    w.B(x0, y, z0, x1, y + 0.25, z1, 'hb_deck', { color: '#6a5a4a', surface: 'metal' });
    w.B(x0, y, z0, x1, y + 1.7, z0 + 0.3, 'hb_hull', { color: '#5a4034', surface: 'metal' });
    w.B(x0, y, z1 - 0.3, x0 + 7, y + 1.7, z1, 'hb_hull', { color: '#5a4034', surface: 'metal' }); w.B(x0 + 11, y, z1 - 0.3, x1, y + 1.7, z1, 'hb_hull', { color: '#5a4034', surface: 'metal' });
    w.B(x0, y, z0, x0 + 0.3, y + 1.7, z1, 'hb_hull', { color: '#5a4034', surface: 'metal' }); w.B(x1 - 0.3, y, z0, x1, y + 1.7, z1, 'hb_hull', { color: '#5a4034', surface: 'metal' });
    w.B(x0 + 2, y + 0.25, z0 + 1.6, x0 + 5, y + 1.5, z0 + 4.4, 'rust'); w.C(x1 - 3, y + 0.25, z0 + 3.5, 1.6, 0.9, 1.6, 'wood');
    w.lootAt('military', x0 + 3.5, y + 1.5, z0 + 3); w.lootAt('crate', x1 - 3, y + 1.15, z0 + 3.5); w.lootAt('jacket', x0 + 9, y + 0.25, z0 + 1.4);
  }
  // mooring dolphins (pile clusters), stranded buoys, rocks, old tyres, a row of stakes
  for (const [x, z] of [[-76, 44], [-44, 60], [-12, 30], [8, 78], [48, 36], [70, 50], [78, 78], [-66, 82]]) {
    const y = at(x, z);
    for (const [dx, dz] of [[0, 0], [0.7, 0.3], [0.2, 0.8]]) {
      if (!w.props.on) { K.cyl(x + dx, y - 0.3, z + dz, 0.26, 3.6, '#4a4034', { seg: 7 }); continue; }
      const lean = [0.35 - dx, 0.37 - dz].map((v) => v * 0.16), k = w.hash(x + dx, z + dz), top = 3.25 + k * 0.16;   // greenheart piles: weed and barnacles up to the tide line, bird lime on top
      K.rod([x + dx, y - 0.3, z + dz], [x + dx + lean[0], y + top, z + dz + lean[1]], 0.275, 0.235, (yy) => (yy < y + 0.55 ? '#23261c' : yy < y + 1.25 ? '#33352a' : yy < y + 1.5 ? '#6d6b60' : '#5a5043'), { seg: 12, rings: 7 }); K.rod([x + dx + lean[0], y + top - 0.01, z + dz + lean[1]], [x + dx + lean[0], y + top + 0.03, z + dz + lean[1]], 0.23, 0.19, '#a8a598');
    }
    if (w.props.on) for (const h of [1.95, 2.02, 2.09, 2.95]) { const L = [[-0.27, -0.22], [0.92, 0.12], [0.36, 1.02], [-0.22, 0.42]]; for (let i = 0; i < 4; i++) { const [a, b] = [L[i], L[(i + 1) % 4]]; K.rod([x + a[0], y + h + (i % 2) * 0.02, z + a[1]], [x + b[0], y + h + ((i + 1) % 2) * 0.02, z + b[1]], h > 2.5 ? 0.02 : 0.032, h > 2.5 ? 0.02 : 0.032, h > 2.5 ? '#4a2a1c' : '#6a6252'); } }   // lashings
    for (const [dx, dz] of [[0, 0], [0.7, 0.3], [0.2, 0.8]]) w.C(x + dx, y - 0.3, z + dz, 0.5, 3.6, 0.5, 'wood', { visible: false });
  }
  for (const [x, z, c] of w.props.on ? [[-34, 26, '#8c3b30'], [22, 58, '#a08a3c'], [56, 44, '#40614c'], [-84, 50, '#8c3b30']] : [[-34, 26, '#b8281e'], [22, 58, '#c8a020'], [56, 44, '#3d6b4a'], [-84, 50, '#b8281e']]) { const y = at(x, z);
    if (w.props.on) {   // stranded channel buoy, leaning in the mud: float, skirt, lattice with a top mark
      const a = w.hash(x, z) * 6.28, t = [Math.cos(a) * 0.22, 1, Math.sin(a) * 0.22], P = (h) => [x + t[0] * h, y - 0.12 + h, z + t[2] * h], lo = (yy) => (yy < y + 0.32 ? '#2f3226' : yy < y + 0.5 ? '#6a5a48' : c);
      K.rod(P(0), P(0.18), 0.55, 0.92, lo, { rings: 2 }); K.rod(P(0.18), P(0.78), 0.94, 0.94, lo, { rings: 5, caps: false }); K.rod(P(0.78), P(0.98), 0.94, 0.62, c); K.rod(P(0.44), P(0.52), 0.99, 0.99, '#4a4a44', { caps: true });
      for (let i = 0; i < 4; i++) { const q = a + i * PI / 2, o = [Math.cos(q), Math.sin(q)], A = P(0.96), B = P(2.2); K.rod([A[0] + o[0] * 0.45, A[1], A[2] + o[1] * 0.45], [B[0] + o[0] * 0.13, B[1], B[2] + o[1] * 0.13], 0.03, 0.03, c); } K.rod(P(1.55), P(1.58), 0.29, 0.29, c); K.rod(P(2.18), P(2.24), 0.24, 0.24, c); K.rod(P(2.24), P(2.5), 0.09, 0.09, '#2a2c2e');
    } else { K.cyl(x, y - 0.1, z, 0.9, 1.2, c, { seg: 10, rTop: 0.5 }); K.cyl(x, y + 1.1, z, 0.12, 1.4, '#2a2c2e', { seg: 5 }); } w.C(x, y - 0.1, z, 1.5, 1.2, 1.5, 'metal', { visible: false }); }
  const Rn = mulberry32(1777);
  for (let i = 0; i < 46; i++) {
    const x = -90 + Rn() * 176, z = 14 + Rn() * 72; if (harborHeight(x, z) > -1 || Math.abs(harborHeight(x, z) - at(x, z)) > 0.01) continue;
    const s = 0.5 + Rn() * 1.1, y = at(x, z);
    if (w.props.on) {
      (K.late ||= []).push(() => {   // when everything that can be searched stands: no stone against a box
        const gap = (X, Z) => w.loot.reduce((m, l) => (Math.abs(l.y - y) < 2 ? Math.min(m, Math.hypot(l.x - X, l.z - Z)) : m), 9), h2 = w.hash(z, x), k = Math.min(s * 0.92, (gap(x, z) - 0.75) / 1.35); if (k > 0.25) K.rock(x, y, z, k, 11 + i, 3);
        for (let j = 0; j < 4; j++) { const a = h2 * 6.28 + j * 1.7, r = s * (1.05 + 0.6 * w.hash(x, z, j + 3)), q = s * (0.10 + 0.24 * w.hash(z, x, j + 5)), X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (harborHeight(X, Z) < -0.8 && gap(X, Z) > 1.0 + q * 1.4) K.rock(X, basinH(X, Z), Z, q, 300 + i * 5 + j, 1); }
      });
    } else K.cyl(x, y - 0.2, z, s, s * 0.9, ['#5c5a52', '#4f4d47', '#66625a'][i % 3], { seg: 6, rTop: s * 0.55 });
    if (s > 0.9) w.B(x - s * 0.7, y - 0.2, z - s * 0.7, x + s * 0.7, y + s * 0.65, z + s * 0.7, 'concrete', { visible: false });
  }
  for (let x = -60; x < -30; x += 2.4) { const y = at(x, 84); K.cyl(x, y - 0.3, 84 - (x + 60) * 0.3, 0.08, 1.8, '#4a4034', { seg: 5 }); }
  // channel buoy in the harbour mouth + boom of floats (the mouth is closed to the player)
  K.cyl(83, WATER - 0.3, 94, 0.8, 1.6, '#3d6b4a', { seg: 10, rTop: 0.5 }); K.cyl(83, WATER + 1.3, 94, 0.08, 1.8, '#2a2c2e', { seg: 5 }); K.glowBox(82.88, WATER + 3.1, 93.88, 83.12, WATER + 3.3, 94.12, '#40ff70');
  for (let x = 75.4; x < 92; x += 1.6) K.cyl(x, WATER - 0.15, 100.3, 0.32, 1.2, '#c8601e', { axis: 'x', seg: 7 });
  w.B(74.6, -6, 100, 91.4, 4, 100.4, 'metal', { visible: false, noBullet: true });
  if (w.props.on) {      // what one runs into there: the net that closed the harbour, on piles, from the mud to above a man's head
    w.B(74.6, -5.2, 100.19, 91.4, 2.5, 100.21, 'fence0', { collide: false, uvs: 0.5 }); for (let x = 74.8; x < 91.6; x += 3.3) K.rod([x, -6, 100.2], [x, 2.7, 100.2], 0.075, 0.075, (y) => (y < -1.4 ? '#39402f' : '#6d6a60'), { seg: 8, rings: 3 }); for (const y of [2.5, 0.4]) K.rod([74.6, y, 100.2], [91.4, y, 100.2], 0.03, 0.03, '#6f736d', { seg: 6 });
  }
  // loot scattered on the mud
  w.lootAt('crate', -30.2, at(-30, 47), 47.4, 0.4); w.lootAt('jacket', -52, at(-52, 33), 33, 1); w.lootAt('crate', 60, at(60, 75), 75.2, 0.3); w.lootAt('toolbox', 8.6, at(8.6, 36), 36.2); w.lootAt('jacket', -68, at(-68, 65), 65.2);
}

// ------------------------------------------------------------ outer perimeter
function perimeter(w, K, T) {
  const H = HB_HALF;
  // west: sea wall of the headland road; east: port fence with the gate gap on the coastal road
  w.B(-H - 1.2, 0, -114, -H - 0.6, 2.4, -45.5, 'concrete', { uvs: 0.3 }); w.B(-H - 1.2, 0, -34.5, -H - 0.6, 2.4, 100, 'concrete', { uvs: 0.3 });
  for (const [z0, z1] of [[-114, -45.5], [-34.5, 100]]) {
    w.B(H + 0.6, 0, z0, H + 0.7, 2.6, z1, 'metal', { visible: false, noBullet: true });
    if (w.props.on) { K.mesh('z', H + 0.65, z0, z1, 2.5); continue; }
    for (let z = z0; z < z1; z += 3) K.bar([H + 0.65, 0, z], [H + 0.65, 2.6, z], 0.08, '#6a6e70');
    K.bar([H + 0.65, 2.6, z0], [H + 0.65, 2.6, z1], 0.06, '#6a6e70'); K.bar([H + 0.65, 1.3, z0], [H + 0.65, 1.3, z1], 0.04, '#6a6e70');
    K.quad([H + 0.66, 0.1, z0], [H + 0.66, 0.1, z1], [H + 0.66, 2.5, z1], [H + 0.66, 2.5, z0], '#4a4f52');
  }
  w.B(92, 0, 99.4, H + 1, 1.3, 100, 'concrete', { uvs: 0.3 });        // pier tip parapet
  w.B(-H - 1, 0, 100, -96, 1.3, 100.6, 'concrete', { uvs: 0.3 });
  // far side of the fence: more stacks as a backdrop
  for (let i = 0; i < 6; i++) T.stack(H + 9, -104 + i * 13.5, 'z', 12.19, 2 + (i % 2), i);
  for (let i = 0; i < 4; i++) T.stack(H + 13, 20 + i * 14, 'z', 12.19, 1 + (i % 3), i + 2);
  K.sign('西 ← 県道 灰浦海岸線', -H - 0.55, 1.8, -47.5, 'e', 3.6, 0.5, { bg: '#1d4a7a' });
}
