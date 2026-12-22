// ============================================================
// GREYZONE — 灰沢ダム: the dam itself.
//  • Body: downstream face (stepped collision shell under one smooth, weathered face mesh), crest
//    road with parapets and lamps, upstream face with the drawdown ring.
//  • Spillway: three radial gates between portal piers, ogee + chute with training walls, stilling
//    basin with baffle blocks and an end sill, the hoist deck (y 43) with three rope hoists and the
//    gate control cabin (放流操作盤).
//  • Two towers standing on the downstream face: east = stair well, west = lift (needs station power).
//    Both stop at the crest (36), the upper gallery (20) and the lower gallery (4).
//  • Inspection galleries between the towers (z 32…34), two adits to the toe, the gauge room (red card).
//  • Intake tower in the reservoir with its footbridge.
// ============================================================
import { addLockedRoom } from '../doors.js';
import { clamp, lerp } from '../utils.js';
import { mulberry32 } from '../noise.js';
import { CREST, LAKE, HWL, TOE, GAL_LO, GAL_UP, BED, DAM, SPILL, BASIN, faceY, faceZ, groundY } from './dam-terrain.js';

const PI = Math.PI;
export const TOWER_E = { x0: 29, x1: 37, z0: 30, z1: 36 };     // stair well
export const TOWER_W = { x0: -37, x1: -29, z0: 30, z1: 36 };   // lift
export const GAL = { x0: -29, x1: 29, z0: 32, z1: 34, h: 2.6 };
export const ADIT_X = 20;                                       // adits at x = ±20, from the lower gallery north to the toe
export const DECK = 43;                                         // hoist deck
export const LIFT = { x0: -35.5, x1: -32.5, z0: 31.5, z1: 34.5, stops: [GAL_LO, GAL_UP, CREST] };
export const GAUGE = { x0: -7, z0: 26, x1: 3, z1: 32 };         // 計測室 (red card), north of the lower gallery
export const INTAKE = { x: 48, z: 53.5, r: 3.6 };
const CONC = '#c9c6bc', CONC_D = '#aaa79c', GATE = '#9a5a44', STEEL = '#6f7d78', RAILC = '#8d9491';

/** Steel stair: invisible collision steps + open treads, stringers and handrails. dir = direction it climbs. */
export function steelStair(w, K, x, z, dir, wd, rise, y0, { color = STEEL, rails = true, run = 0.3 } = {}) {
  const steps = Math.ceil(rise / 0.22), sr = rise / steps, B = K.b('steel');
  const dx = dir === 'e' ? 1 : dir === 'w' ? -1 : 0, dz = dir === 's' ? 1 : dir === 'n' ? -1 : 0;
  const prev = w._tag; w._tag = 'stairs';
  for (let i = 0; i < steps; i++) {
    const a0 = i * run, a1 = (i + 1) * run, top = y0 + (i + 1) * sr;
    const bx0 = dx ? x + dx * a0 : x - wd / 2, bx1 = dx ? x + dx * a1 : x + wd / 2, bz0 = dz ? z + dz * a0 : z - wd / 2, bz1 = dz ? z + dz * a1 : z + wd / 2;
    w.B(bx0, top - 0.5, bz0, bx1, top, bz1, 'metal', { visible: false, noNav: true });
    B.box(Math.min(bx0, bx1), top - 0.04, Math.min(bz0, bz1), Math.max(bx0, bx1), top, Math.max(bz0, bz1), color);
  }
  w._tag = prev;
  const L = steps * run, ex = x + dx * L, ez = z + dz * L;
  for (const s of [-1, 1]) {
    const ox = dz ? s * wd / 2 : 0, oz = dx ? s * wd / 2 : 0;
    B.bar([x + ox, y0 - 0.1, z + oz], [ex + ox, y0 + rise - 0.1, ez + oz], 0.06, color, 0.22);
    if (rails) K.rail([[x + ox, y0, z + oz], [ex + ox, y0 + rise, ez + oz]], { step: 1.5, color: RAILC, collide: false });
  }
  return L;
}

export function buildDamBody(w, K) {
  K.region = 'dam';
  const R = mulberry32(3611);
  const X = (x0, y0, z0, x1, y1, z1, o = {}) => w.B(x0, y0, z0, x1, y1, z1, 'concrete', { visible: false, ...o });
  const F = K.b('face'), Cn = K.b('conc'), Ms = K.b('mossy'), St = K.b('steel'), So = K.b('solid');
  const mu = (x, v) => [(x + 70) / 140, v];           // macro UV on the face
  const wallMu = (x, depth, H = 12) => [(x + 70) / 140, 1 - 0.235 * clamp(depth / H, 0, 1)];
  /** Vertical wall quad with the generic weathering strip. Points a→b along the top edge (front on the left-hand normal side). */
  const wallQ = (a, b, yTop, yBot, col = CONC, H = 12) => {
    F.quad([a[0], yBot, a[1]], [b[0], yBot, b[1]], [b[0], yTop, b[1]], [a[0], yTop, a[1]], col, null,
      [wallMu(a[0] + a[1], yTop - yBot, H), wallMu(b[0] + b[1], yTop - yBot, H), wallMu(b[0] + b[1], 0), wallMu(a[0] + a[1], 0)]);
  };

  // ============================================================ downstream face
  const sx0 = SPILL.x0 - 1.2, sx1 = SPILL.x1 + 1.2;   // outer faces of the training walls
  for (let i = 0; i < DAM.run; i++) {
    const z0 = DAM.toeZ + i, top = faceY(z0 + 0.5);
    const ranges = z0 + 0.5 >= TOWER_E.z0 ? [[DAM.x0, TOWER_W.x0], [TOWER_W.x1, sx0], [sx1, TOWER_E.x0], [TOWER_E.x1, DAM.x1]] : [[DAM.x0, sx0], [sx1, DAM.x1]];
    for (const [a, b] of ranges) X(a, top - 3.2, z0, b, top, z0 + 1);
    const ct = Math.max(BED, top - SPILL.drop);       // chute
    X(SPILL.x0, ct - 3, z0, SPILL.x1, ct, z0 + 1);
    for (const [a, b] of [[sx0, SPILL.x0], [SPILL.x1, sx1]]) X(a, ct - 3, z0, b, top + 1.4, z0 + 1);   // training walls
  }
  X(DAM.x0, 20, DAM.z0 - 0.5, DAM.x1, CREST, DAM.z0 + 0.02);            // vertical head of the face (keeps anything from being lifted onto the crest)
  // face mesh (weathering atlas: u along the crest, v up the slope)
  const vTop = 0.72 * (1 - 3 / 45), zT = DAM.z0, yT = DAM.faceTop;      // top 3 m are vertical
  for (const [a, b] of [[DAM.x0 - 4, sx0], [sx1, DAM.x1 + 4]]) {
    F.quad([b, 0, DAM.toeZ], [a, 0, DAM.toeZ], [a, yT, zT], [b, yT, zT], CONC, null, [mu(b, 0), mu(a, 0), mu(a, vTop), mu(b, vTop)]);
    F.quad([b, yT, zT], [a, yT, zT], [a, CREST, zT], [b, CREST, zT], CONC, null, [mu(b, vTop), mu(a, vTop), mu(a, 0.72), mu(b, 0.72)]);
    F.quad([b, -3, DAM.toeZ], [a, -3, DAM.toeZ], [a, 0, DAM.toeZ], [b, 0, DAM.toeZ], CONC_D);   // toe kerb down into the ground
  }
  // ============================================================ spillway: ogee, chute, training walls
  {
    const chY = (z) => Math.max(BED - 0.4, faceY(z) - SPILL.drop);
    // ogee crest (z 40 → 36) and the chute down to the basin floor
    const prof = [[40.2, SPILL.sill - 1.2], [39.4, SPILL.sill - 0.2], [38.6, SPILL.sill], [37.6, SPILL.sill - 0.25], [36.6, SPILL.sill - 0.9], [35.6, chY(35.6)], [10.4, chY(10.4)], [9.2, BED - 0.4]];
    let s = 0; const len = prof.reduce((t, p, i) => (i ? t + Math.hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1]) : 0), 0);
    for (let i = 1; i < prof.length; i++) {
      const [za, ya] = prof[i - 1], [zb, yb] = prof[i], l = Math.hypot(zb - za, yb - ya), va = 0.7 * (1 - s / len), vb = 0.7 * (1 - (s + l) / len);
      F.quad([SPILL.x1, yb, zb], [SPILL.x0, yb, zb], [SPILL.x0, ya, za], [SPILL.x1, ya, za], '#b5b3a8', null, [mu(SPILL.x1, vb), mu(SPILL.x0, vb), mu(SPILL.x0, va), mu(SPILL.x1, va)]);
      s += l;
    }
    // training walls (1.2 m thick, top 1.4 m above the face)
    for (const [a, b, inner] of [[sx0, SPILL.x0, SPILL.x0], [SPILL.x1, sx1, SPILL.x1]]) {
      const za = DAM.toeZ - 0.4, zb = 35.6, ta = 1.4, tb = faceY(zb) + 1.4;
      Cn.quad([a, ta, za], [b, ta, za], [b, tb, zb], [a, tb, zb], CONC);                                   // top
      const outer = a === sx0 ? a : b, sgn = a === sx0 ? -1 : 1;
      // inner side (towards the chute) and outer side, with the wall strip
      F.quad([inner, chY(za), za], [inner, chY(zb), zb], [inner, tb, zb], [inner, ta, za], CONC_D, null, [wallMu(za * 3, 4, 4), wallMu(zb * 3, 4, 4), wallMu(zb * 3, 0), wallMu(za * 3, 0)]);
      F.quad([outer, 0, za], [outer, faceY(zb), zb], [outer, tb, zb], [outer, ta, za], CONC, null, [wallMu(za * 3 + 9, 1.4, 4), wallMu(zb * 3 + 9, 1.4, 4), wallMu(zb * 3 + 9, 0), wallMu(za * 3 + 9, 0)]);
      Cn.quad([a, BED, za], [b, BED, za], [b, ta, za], [a, ta, za], CONC);                                 // toe end
      void sgn;
    }
    // falling water: the centre gate leaks a broad veil, the side gates weep
    const Fl = K.b('flow');
    const veil = (x0, x1, lift, uo) => {
      let v = 0;
      for (let i = 1; i < prof.length - 1; i++) {
        const [za, ya] = prof[i - 1], [zb, yb] = prof[i], l = Math.hypot(zb - za, yb - ya);
        Fl.quad([x1, yb + lift, zb], [x0, yb + lift, zb], [x0, ya + lift, za], [x1, ya + lift, za], '#ffffff', [[uo + (x1 - x0) / 6, (v + l) / 7], [uo, (v + l) / 7], [uo, v / 7], [uo + (x1 - x0) / 6, v / 7]]);
        v += l;
      }
    };
    veil(-3.6, 3.6, 0.06, 0); veil(-12.5, -10.5, 0.05, 0.3); veil(7.4, 8.6, 0.05, 0.6);
  }
  // ============================================================ stilling basin
  {
    const { x0, x1, z0, z1 } = BASIN;
    for (const [a, b] of [[sx0, x0], [x1, sx1]]) { w.B(a, BED - 1, z0, b, TOE, DAM.toeZ, 'dm_mossy', { color: '#b9b7aa' }); }   // side walls
    Ms.box(sx0, BED - 1, z0 - 1.6, sx1, 0.62, z0, '#b0ae9f', 'b');                                                                    // end sill (terrain is raised to 0.6 under it: a crossing)
    for (let r = 0; r < 2; r++) for (let x = x0 + 2 + r * 1.6; x < x1 - 1.5; x += 3.2) w.B(x, BED, 2 - r * 6, x + 1.3, BED + 1.5, 3.4 - r * 6, 'dm_mossy', { color: '#9c9a8c' });   // baffle blocks
    for (const x of [x0 - 0.6, x1 + 0.6]) K.rail([[x, TOE, z0 + 0.1], [x, TOE, DAM.toeZ - 0.6]], { color: RAILC });
    K.rail([[sx0, 0.62, z0 - 1.5], [sx1, 0.62, z0 - 1.5]], { color: RAILC, collide: false });
    K.sign('放流注意', x1 + 1.22, 1.3, -6, 'e', 1.6, 0.9, { bg: '#e8d83a', fg: '#1a1a1a', sub: 'サイレンが鳴ったら河原から離れること' });
    K.sign('放流注意', x0 - 1.22, 1.3, -6, 'w', 1.6, 0.9, { bg: '#e8d83a', fg: '#1a1a1a', sub: 'サイレンが鳴ったら河原から離れること' });
  }

  // ============================================================ crest: deck, parapets, lamps
  {
    const As = K.b('asphalt'); As.uvs = 0.12;
    const bays = [[DAM.x0 - 2, SPILL.x0 - 1.2], [SPILL.x0 - 1.2, SPILL.x1 + 1.2], [SPILL.x1 + 1.2, DAM.x1 + 2]];
    for (const [a, b] of bays) {
      As.quad([a, CREST + 0.005, 42.8], [b, CREST + 0.005, 42.8], [b, CREST + 0.005, 37.2], [a, CREST + 0.005, 37.2], '#ffffff');
      for (const [z0, z1] of [[36, 37.2], [42.8, 44]]) Cn.quad([a, CREST + 0.12, z1], [b, CREST + 0.12, z1], [b, CREST + 0.12, z0], [a, CREST + 0.12, z0], '#bdbab0');   // sidewalks
      Cn.quad([a, CREST, 37.2], [b, CREST, 37.2], [b, CREST + 0.12, 37.2], [a, CREST + 0.12, 37.2], '#a9a69c');
      Cn.quad([b, CREST, 42.8], [a, CREST, 42.8], [a, CREST + 0.12, 42.8], [b, CREST + 0.12, 42.8], '#a9a69c');
    }
    for (let x = -68; x < 70; x += 6) So.quad([x, CREST + 0.012, 40.06], [x + 2.6, CREST + 0.012, 40.06], [x + 2.6, CREST + 0.012, 39.94], [x, CREST + 0.012, 39.94], '#cfcab0');   // faded centre line
    X(DAM.x0 - 2, CREST - 0.3, DAM.z0, DAM.x1 + 2, CREST + 0.12, 37.2); X(DAM.x0 - 2, CREST - 0.3, 42.8, DAM.x1 + 2, CREST + 0.12, DAM.z1);
    Cn.box(SPILL.x0, CREST - 1, 36, SPILL.x1, CREST - 0.01, 44, CONC_D, 't');   // bridge deck over the gate bays
    // parapets: 0.85 m concrete + steel top rail, in 10 m panels; gaps at the tower doors, hoist stair and intake bridge
    const gapsN = [[-31.6, -30.2], [29.4, 30.8], [25.9, 27.3]], gapsS = [[INTAKE.x - 0.9, INTAKE.x + 0.9]];
    const parapet = (z0, z1, gaps, face) => {
      let x = DAM.x0;
      const segs = [];
      for (const g of gaps.slice().sort((p, q) => p[0] - q[0])) { segs.push([x, g[0]]); x = g[1]; }
      segs.push([x, DAM.x1]);
      for (const [a, b] of segs) {
        w.B(a, CREST, z0, b, CREST + 0.85, z1, 'dm_mossy', { visible: false });
        w.B(a, CREST + 0.85, z0 + 0.1, b, CREST + 1.12, z1 - 0.1, 'metal', { visible: false, noBullet: true });
        for (let p = a; p < b - 0.01; p += 10) {
          const q = Math.min(b, p + 10), t = 0.86 + R() * 0.2, col = [0.8 * t, 0.79 * t, 0.74 * t];
          Ms.box(p + 0.02, CREST, z0, q - 0.02, CREST + 0.85, z1, col, 'b');
          Ms.box(p - 0.02, CREST + 0.85, z0 - 0.04, q + 0.02, CREST + 0.95, z1 + 0.04, [col[0] * 0.92, col[1] * 0.92, col[2] * 0.9], 'b');
        }
        K.rail([[a + 0.1, CREST + 0.95, (z0 + z1) / 2], [b - 0.1, CREST + 0.95, (z0 + z1) / 2]], { h: 0.2, rails: [0.2], step: 2.5, color: RAILC, collide: false });
      }
      void face;
    };
    parapet(36, 36.35, gapsN, 'n'); parapet(43.65, 44, gapsS, 's');
    // street lamps every 20 m (alternating sides)
    let k = 0;
    for (let x = -64; x <= 64; x += 16, k++) {
      if (Math.abs(x) < 17) continue;
      const z = k % 2 ? 43.5 : 36.5, dz = k % 2 ? -1 : 1;
      K.streetLamp(x, CREST + 0.12, z, 0, dz);
    }
    // upstream face: bleached drawdown ring between the water and the high-water mark, dark wet band at the water line
    const ux0 = DAM.x0 - 4, ux1 = DAM.x1 + 4, zU = DAM.z1;
    const band = (y1, y0, col) => F.quad([ux0, y0, zU], [ux1, y0, zU], [ux1, y1, zU], [ux0, y1, zU], col, null, [wallMu(ux0, CREST - y0), wallMu(ux1, CREST - y0), wallMu(ux1, CREST - y1), wallMu(ux0, CREST - y1)]);
    band(CREST, HWL + 0.2, CONC); band(HWL + 0.2, LAKE + 0.5, '#e2dccb'); band(LAKE + 0.5, LAKE - 0.2, '#6d6a5c'); band(LAKE - 0.2, 4, '#4f5548');
    // name plate + water-level gauge board
    K.sign('灰沢ダム', -66, CREST + 1.5, 36.36, 's', 2.6, 0.8, { bg: '#3d3a34', fg: '#d8cfa8', sub: '昭和四十七年三月竣工　堤高 三六・〇米' });
    K.sign('貯水位', -40, CREST + 0.55, 43.64, 'n', 0.9, 0.5, { bg: '#f1eee2', fg: '#1b3a6a', sub: 'EL.431.0  常時満水位 -3.0m' });
    K.sign('立入禁止', 46, CREST + 0.55, 43.64, 'n', 1.0, 0.56, { bg: '#f1eee2', fg: '#1a1a1a', style: 'danger', sub: '取水塔 関係者以外立入禁止' });
  }

  // ============================================================ spillway piers, gates, hoist deck
  {
    const piers = [[SPILL.x0 - 1.2, SPILL.x0], [-6, -4], [4, 6], [SPILL.x1, SPILL.x1 + 1.2]];
    const deckZ0 = 35.4, deckZ1 = 44.6;
    for (const [a, b] of piers) {
      // below the road: pier body from the ogee to the bridge deck, nose towards the reservoir
      F.quad([a, 4, 45.2], [b, 4, 45.2], [b, CREST, 45.2], [a, CREST, 45.2], CONC, null, [wallMu(a, 12), wallMu(b, 12), wallMu(b, 0), wallMu(a, 0)]);
      for (const [x, sgn] of [[a, -1], [b, 1]]) {
        const p = sgn > 0 ? [[x, 33.4], [x, 45.2]] : [[x, 45.2], [x, 33.4]];
        wallQ(p[0], p[1], CREST, SPILL.sill - 3, CONC_D, 8);
      }
      F.quad([b, faceY(33.4) - 2.5, 33.4], [a, faceY(33.4) - 2.5, 33.4], [a, CREST, 33.4], [b, CREST, 33.4], CONC, null, [wallMu(b, 8), wallMu(a, 8), wallMu(a, 0), wallMu(b, 0)]);
      X(a, 20, 33.4, b, CREST, 36); X(a, 20, 44, b, CREST + 0.9, 45.2);
      // above the road: two columns (road passes between them) + cross beam carrying the hoist deck
      for (const [z0, z1] of [[35.4, 37.1], [42.9, 44.6]]) w.B(a, CREST, z0, b, DECK - 0.5, z1, 'dm_conc', { color: CONC });
      w.B(a, DECK - 1.3, 37.1, b, DECK - 0.5, 42.9, 'dm_conc', { color: CONC });
    }
    w.B(SPILL.x0 - 2, DECK - 0.5, deckZ0, SPILL.x1 + 1.8, DECK, deckZ1, 'dm_conc', { color: '#bcb9ae' });   // hoist deck slab
    w.B(13.9, DECK - 0.3, 34.6, 15.9, DECK, deckZ0, 'metal', { color: STEEL });                              // stair landing
    // deck railing
    const dx0 = SPILL.x0 - 2, dx1 = SPILL.x1 + 1.8;
    K.rail([[dx0, DECK, deckZ0 + 0.06], [13.9, DECK, deckZ0 + 0.06]], { color: RAILC });
    K.rail([[13.9, DECK, 34.66], [13.9, DECK, deckZ0 + 0.06]], { color: RAILC }); K.rail([[13.9, DECK, 34.66], [15.9, DECK, 34.66]], { color: RAILC });
    K.rail([[dx1, DECK, deckZ0 + 0.6], [dx1, DECK, deckZ1 - 0.06], [dx0, DECK, deckZ1 - 0.06], [dx0, DECK, deckZ0 + 0.06]], { color: RAILC });
    // radial gates (skin plate = part of a cylinder about the trunnion axis), arms, hoist ropes
    const bayX = [[SPILL.x0, -6], [-4, 4], [6, SPILL.x1]];
    bayX.forEach(([a, b], bi) => {
      const ty = SPILL.sill + 3.2, tz = 34.6, rad = Math.hypot(3.2, 4);           // trunnion pin
      const a0 = Math.atan2(SPILL.sill + (bi === 1 ? 0.35 : 0.05) - ty, 38.6 - tz), a1 = a0 + 0.98, seg = 7;
      for (let i = 0; i < seg; i++) {
        const A = lerp(a0, a1, i / seg), B2 = lerp(a0, a1, (i + 1) / seg);
        const pa = [ty + Math.sin(A) * rad, tz + Math.cos(A) * rad], pb = [ty + Math.sin(B2) * rad, tz + Math.cos(B2) * rad];
        const t = 0.86 + R() * 0.2;
        St.quad([a + 0.06, pa[0], pa[1]], [b - 0.06, pa[0], pa[1]], [b - 0.06, pb[0], pb[1]], [a + 0.06, pb[0], pb[1]], [0.6 * t, 0.33 * t, 0.26 * t]);
        if (i % 2 === 0) St.bar([a + 0.1, pa[0], pa[1] - 0.2], [b - 0.1, pa[0], pa[1] - 0.2], 0.3, '#7a4636');   // horizontal girders (downstream side)
      }
      for (const x of [a + 0.5, b - 0.5]) {
        for (const A of [a0 + 0.12, a0 + 0.8]) St.bar([x, ty, tz], [x, ty + Math.sin(A) * (rad - 0.2), tz + Math.cos(A) * (rad - 0.2)], 0.28, '#7a4636');
        St.cyl(x - 0.3, ty, tz, 0.32, 0.6, '#4a4f4c', { axis: 'x', seg: 8 });
        Cn.box(x - 0.45, ty - 0.9, tz - 0.9, x + 0.45, ty + 0.5, tz - 0.2, CONC_D);
        St.bar([x, ty + Math.sin(a1) * rad, tz + Math.cos(a1) * rad], [x, DECK - 0.5, 39.4], 0.05, '#3a3d3b');   // hoist rope
      }
      // hoist on the deck: drum, gearbox, motor, guard rail
      const cx = (a + b) / 2;
      St.box(cx - 2.6, DECK, 38.4, cx + 2.6, DECK + 0.25, 41.4, '#5a625d');
      St.cyl(cx - 2.2, DECK + 0.95, 39.4, 0.55, 1.5, '#6f7a74', { axis: 'x', seg: 12 }); St.cyl(cx + 0.7, DECK + 0.95, 39.4, 0.55, 1.5, '#6f7a74', { axis: 'x', seg: 12 });
      St.box(cx - 0.6, DECK + 0.25, 38.7, cx + 0.6, DECK + 1.7, 41.2, '#77857e'); St.box(cx - 0.35, DECK + 1.7, 39.2, cx + 0.35, DECK + 2.05, 40.4, '#5a625d');
      St.cyl(cx - 0.3, DECK + 1.0, 40.9, 0.42, 1.1, '#4d6a80', { axis: 'z', seg: 10 });
      w.B(cx - 2.6, DECK, 38.4, cx + 2.6, DECK + 1.7, 41.4, 'metal', { visible: false });
      K.sign(`${bi + 1}号ゲート巻上機`, cx, DECK + 1.2, 38.68, 'n', 1.1, 0.34, { bg: '#e9e6da', fg: '#1b2a3a' });
      // gate bay water on the reservoir side is the lake plane; a stop-log slot shadow on the pier
    });
    // control cabin on the deck (放流操作盤 inside)
    const cx0 = -15.4, cx1 = -11.2, cz0 = 36.0, cz1 = 38.3;
    w.shell(cx0, cz0, cx1, cz1, DECK, 2.5, { t: 0.15, mat: 'paint', floor: false, ops: { s: [{ at: -12.2, w: 0.95, y1: 2.05 }, { at: -14.2, w: 1.2, y0: 1.0, y1: 1.9 }], e: [{ at: 37.1, w: 1.2, y0: 1.0, y1: 1.9 }] }, roofMat: 'metal' });
    w.B(cx0 + 0.3, DECK, cz0 + 0.2, cx0 + 2.3, DECK + 1.05, cz0 + 0.7, 'metal', { color: '#6f7a74' });   // gate control desk
    K.glow(cx0 + 0.5, DECK + 1.06, cz0 + 0.3, cx0 + 0.62, DECK + 1.1, cz0 + 0.42, '#40ff70', 1.6); K.glow(cx0 + 0.8, DECK + 1.06, cz0 + 0.3, cx0 + 0.92, DECK + 1.1, cz0 + 0.42, '#ffb020', 1.6);
    K.sign('放流操作盤', cx0 + 1.3, DECK + 1.6, cz0 + 0.09, 's', 1.3, 0.4, { bg: '#b8241c', fg: '#ffffff', sub: '操作前にサイレン吹鳴を確認' });
    K.sign('巻上機室', -12.2, DECK + 2.25, cz1 + 0.09, 's', 0.9, 0.28, { bg: '#e9e6da', fg: '#1b2a3a' });
    w.dmGatePanel = { x: cx0 + 1.3, y: DECK + 1.0, z: cz0 + 0.75 };
    // siren + loudspeaker mast on the cabin roof
    St.cyl(-13.3, DECK + 2.8, 37.1, 0.06, 2.6, '#7a807c', { seg: 6 }); St.cyl(-13.3, DECK + 5.0, 37.1, 0.3, 0.5, '#c9c2a4', { rTop: 0.12, seg: 8, axis: 'z' }); St.cyl(-13.3, DECK + 5.0, 36.6, 0.12, 0.5, '#c9c2a4', { rTop: 0.3, seg: 8, axis: 'z' });
    // external steel stair, crest → deck (cantilevered on the downstream side, east of the spillway)
    w.B(25.8, CREST - 0.2, 34.7, 27.4, CREST, 36.0, 'metal', { color: STEEL });
    const L = steelStair(w, K, 25.8, 35.3, 'w', 1.2, DECK - CREST, CREST, { run: 0.31 });
    void L;
    K.rail([[27.4, CREST, 34.7], [27.4, CREST, 36.0]], { color: RAILC }); K.rail([[25.8, CREST, 34.7], [27.4, CREST, 34.7]], { color: RAILC });
    for (const x of [26.6, 22.5, 18.4]) St.bar([x, CREST - 0.2, 35.3], [x, faceY(33.2), 33.2], 0.12, '#59625d');   // brackets
  }

  // ============================================================ towers
  const tower = (T, lift) => {
    const { x0, x1, z0, z1 } = T, top = CREST + 3.6, t = 0.3;
    const galSide = lift ? 'e' : 'w', doorAt = lift ? -30.9 : 30.1;
    // walls run from the bottom of the shaft to the roof; only the part above the face is ever seen from outside
    for (const [ya, yb] of [[0, GAL_LO], [GAL_LO, GAL_UP], [GAL_UP, CREST], [CREST, top]]) {
      const gal = ya === GAL_LO || ya === GAL_UP ? [{ at: 33, w: 2, y0: 0, y1: 2.4 }] : [];
      w.wall('x', z0 + t / 2, x0, x1, ya, yb - ya, t, 'dm_conc', []);
      w.wall('x', z1 - t / 2, x0, x1, ya, yb - ya, t, 'dm_conc', ya === CREST ? [{ at: doorAt, w: 1.2, y0: 0, y1: 2.1 }, { at: lift ? -34 : 34, w: 1.4, y0: 1.1, y1: 2.2 }] : []);
      w.wall('z', x0 + t / 2, z0 + t, z1 - t, ya, yb - ya, t, 'dm_conc', galSide === 'w' ? gal : []);
      w.wall('z', x1 - t / 2, z0 + t, z1 - t, ya, yb - ya, t, 'dm_conc', galSide === 'e' ? gal : []);
    }
    w.B(x0 - 0.25, top, z0 - 0.25, x1 + 0.25, top + 0.3, z1 + 0.25, 'dm_conc', { color: CONC_D });
    w.B(x0 + t, GAL_LO - 0.4, z0 + t, x1 - t, GAL_LO, z1 - t, 'dm_conc');                                // shaft floor
    (w.rooms ||= []).push({ x0: x0 + t, z0: z0 + t, x1: x1 - t, z1: z1 - t, y0: CREST, h: 3.5 });
    K.sign(lift ? '昇降機室' : '監査廊入口', doorAt, CREST + 2.45, z1 + 0.02, 's', 1.2, 0.34, { bg: '#e9e6da', fg: '#1b2a3a', sub: lift ? 'ELEVATOR' : 'GALLERY ACCESS' });
    // weathering quads over the visible faces (north + sides, above the dam face)
    const yb = faceY(z0) - 0.3;
    F.quad([x1 + 0.01, yb, z0 - 0.01], [x0 - 0.01, yb, z0 - 0.01], [x0 - 0.01, top, z0 - 0.01], [x1 + 0.01, top, z0 - 0.01], CONC, null, [wallMu(x1, 12), wallMu(x0, 12), wallMu(x0, 0), wallMu(x1, 0)]);
    for (const [x, sgn] of [[x0 - 0.01, -1], [x1 + 0.01, 1]]) {
      const A = sgn > 0 ? [x, z0] : [x, z1], B2 = sgn > 0 ? [x, z1] : [x, z0];
      F.quad([A[0], faceY(A[1]) - 0.3, A[1]], [B2[0], faceY(B2[1]) - 0.3, B2[1]], [B2[0], top, B2[1]], [A[0], top, A[1]], CONC, null, [wallMu(A[1] * 4, 10), wallMu(B2[1] * 4, 10), wallMu(B2[1] * 4, 0), wallMu(A[1] * 4, 0)]);
    }
  };
  tower(TOWER_E, false); tower(TOWER_W, true);
  // ---- east tower: scissor stairs, 16 flights of 2 m between landings (west landings at 36, 32 … 4; east at 34 … 6)
  {
    const { x0, x1, z0, z1 } = TOWER_E, t = 0.3, lw = 1.5, fx0 = x0 + t + lw, fx1 = x1 - t - lw, nSteps = 11, run = (fx1 - fx0) / nSteps;
    const lanes = [[z0 + t, z0 + t + 1.55], [z1 - t - 1.55, z1 - t]];                    // A (north), B (south)
    w.B(fx0, GAL_LO, lanes[0][1], fx1, CREST + 1.0, lanes[1][0], 'dm_conc', { color: CONC_D });   // core wall between the lanes
    const prev = w._tag; w._tag = 'stairs';
    for (let k = 0; k < 16; k++) {
      const yTop = CREST - 2 * k, east = k % 2 === 0, lane = lanes[k % 2];
      for (let i = 0; i < nSteps; i++) {
        const top = yTop - (i + 1) * (2 / nSteps) + 2 / nSteps, a = east ? fx0 + i * run : fx1 - (i + 1) * run;
        w.B(a, top - 2 / nSteps - 0.35, lane[0], a + run, top - 2 / nSteps, lane[1], 'dm_conc', { color: '#b3b0a5' });
      }
      // landing at the bottom of this flight
      const ly = yTop - 2, lx0 = east ? fx1 : x0 + t, lx1 = east ? x1 - t : fx0;
      if (k < 15) w.B(lx0, ly - 0.25, z0 + t, lx1, ly, z1 - t, 'dm_conc', { color: '#b3b0a5' });
    }
    w.B(x0 + t, CREST - 0.25, z0 + t, fx0, CREST, z1 - t, 'dm_conc', { color: '#b3b0a5' });   // top landing (crest door)
    w.B(fx0, CREST, lanes[1][0], fx0 + 0.08, CREST + 1.1, z1 - t, 'metal', { color: '#8d9491' });   // guard at the open well over lane B
    w._tag = prev;
    for (let y = GAL_LO; y < CREST; y += 4) K.glow(x0 + t + 0.02, y + 2.2, 32.7, x0 + t + 0.06, y + 2.35, 33.3, y % 8 ? '#ffd9a0' : '#ffb070', 1.4);
    for (let k = 0; k < 9; k++) K.sign(`EL.${395 + (CREST - 4 * k)}`, x0 + t + 0.02, CREST - 4 * k + 1.7, 31.2, 'e', 0.6, 0.22, { bg: '#e9e6da', fg: '#1b2a3a' });
    for (let y = 8; y <= 32; y += 8) (w.rooms ||= []).push({ x0: x0 + t, z0: z0 + t, x1: x0 + t + lw, z1: z1 - t, y0: y, h: 3.6 });
  }
  // ---- west tower: lift shaft + lobbies (the car itself is run by the map runtime)
  {
    const { x0, x1, z0, z1 } = TOWER_W, t = 0.3;
    for (const y of [GAL_UP, CREST]) w.B(LIFT.x1, y - 0.25, z0 + t, x1 - t, y, z1 - t, 'dm_conc', { color: '#b3b0a5' });   // lobby floors
    w.B(x0 + t, GAL_LO, z0 + t, LIFT.x0 - 0.1, CREST + 3.3, z1 - t, 'dm_conc', { color: CONC_D });                          // machinery side (solid)
    for (const [a, b] of [[z0 + t, LIFT.z0 - 0.1], [LIFT.z1 + 0.1, z1 - t]]) w.B(LIFT.x0 - 0.1, GAL_LO, a, LIFT.x1, CREST + 3.3, b, 'dm_conc', { color: CONC_D });   // shaft side walls
    for (const y of LIFT.stops) {
      w.B(LIFT.x1 - 0.02, y + 2.2, LIFT.z0, LIFT.x1 + 0.12, y + (y === CREST ? 3.3 : 15.7), LIFT.z1, 'dm_conc', { color: CONC_D });    // shaft front above each door
      K.sign('昇降機', LIFT.x1 + 0.14, y + 2.38, 33, 'e', 0.9, 0.24, { bg: '#1d3a2a', fg: '#e8e4d6' });
      K.glow(LIFT.x1 + 0.13, y + 1.25, LIFT.z1 + 0.25, LIFT.x1 + 0.16, y + 1.33, LIFT.z1 + 0.33, '#ff4030', 1.2);
      St.box(LIFT.x1 + 0.02, y + 1.0, LIFT.z1 + 0.15, LIFT.x1 + 0.12, y + 1.5, LIFT.z1 + 0.45, '#4d5652');
    }
    (w.rooms ||= []).push({ x0: LIFT.x1, z0: z0 + t, x1: x1 - t, z1: z1 - t, y0: GAL_UP, h: 3 }, { x0: LIFT.x1, z0: z0 + t, x1: x1 - t, z1: z1 - t, y0: GAL_LO, h: 3 });
  }

  // ============================================================ galleries
  const gallery = (y, name) => {
    const { x0, x1, z0, z1, h } = GAL;
    const n = 12, L = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      const a = x0 + i * L, b = a + L, t = 0.84 + R() * 0.22, col = [0.74 * t, 0.74 * t, 0.7 * t], wet = R() < 0.4;
      const skipN = y === GAL_LO && ((ADIT_X - 1 < b && ADIT_X + 1 > a) || (-ADIT_X - 1 < b && -ADIT_X + 1 > a) || (GAUGE.x0 < b && GAUGE.x1 > a));
      if (!skipN) w.B(a, y, z0 - 0.4, b, y + h + 0.4, z0, 'dm_mossy', { color: wet ? [col[0] * 0.8, col[1] * 0.84, col[2] * 0.78] : col });
      w.B(a, y, z1, b, y + h + 0.4, z1 + 0.4, 'dm_mossy', { color: col });
      w.B(a, y - 0.4, z0 - 0.4, b, y, z1 + 0.4, 'dm_conc', { color: [col[0] * 0.8, col[1] * 0.8, col[2] * 0.78] });
      w.B(a, y + h, z0, b, y + h + 0.4, z1, 'dm_mossy', { color: [col[0] * 0.86, col[1] * 0.86, col[2] * 0.84] });
      // haunches (the classic horseshoe section)
      Ms.quad([a, y + h - 0.45, z0], [b, y + h - 0.45, z0], [b, y + h, z0 + 0.45], [a, y + h, z0 + 0.45], col);
      Ms.quad([b, y + h - 0.45, z1], [a, y + h - 0.45, z1], [a, y + h, z1 - 0.45], [b, y + h, z1 - 0.45], col);
      // seepage: white scale under a lift joint, a rust trail from a drain hole
      if (wet) { const sx = a + R() * (L - 1); So.quad([sx, y + 0.1, z1 - 0.012], [sx + 0.5 + R(), y + 0.1, z1 - 0.012], [sx + 0.3 + R() * 0.5, y + 1.6 + R() * 0.8, z1 - 0.012], [sx + 0.1, y + 1.6 + R() * 0.8, z1 - 0.012], '#d9d6c6'); }
      if (R() < 0.5) { const sx = a + R() * (L - 0.4); St.cyl(sx, y + 1.1, z0 - 0.05, 0.04, 0.12, '#5a3a28', { axis: 'z', seg: 6 }); So.quad([sx - 0.07, y + 0.05, z0 + 0.012], [sx + 0.07, y + 0.05, z0 + 0.012], [sx + 0.03, y + 1.08, z0 + 0.012], [sx - 0.03, y + 1.08, z0 + 0.012], '#7a4a2c'); }
      if (i % 2 === 0) { K.glow(a + L / 2 - 0.15, y + h - 0.12, z1 - 0.5, a + L / 2 + 0.15, y + h - 0.06, z1 - 0.4, R() < 0.25 ? '#3a2a18' : '#ffd9a0', 1.5); }
      (w.rooms ||= []).push({ x0: a, z0, x1: b, z1, y0: y, h: i % 2 ? 0 : h });
    }
    // gutter with standing water, cable tray, drain pipe, distance marks
    So.quad([x0, y + 0.012, z0 + 0.32], [x1, y + 0.012, z0 + 0.32], [x1, y + 0.012, z0 + 0.06], [x0, y + 0.012, z0 + 0.06], '#2c3430');
    St.tube([[x0, y + 2.05, z1 - 0.12], [x1, y + 2.05, z1 - 0.12]], 0.05, '#4a504c', 6);
    St.box(x0, y + 2.25, z1 - 0.3, x1, y + 2.29, z1 - 0.02, '#5d6460');
    St.tube([[x0, y + 0.35, z1 - 0.16], [x1, y + 0.35, z1 - 0.16]], 0.09, '#6a5a4a', 6);
    for (let x = x0 + 5; x < x1; x += 10) K.sign(`${name} ${Math.round(x - x0)}m`, x, y + 1.75, z0 + 0.02, 's', 0.7, 0.2, { bg: '#e9e6da', fg: '#1b2a3a' });
    K.sign('頭上注意', x0 + 1.2, y + 2.2, z0 + 0.02, 's', 0.6, 0.22, { bg: '#e8d83a', fg: '#1a1a1a' });
    // measuring instruments in niches
    for (const x of y === GAL_UP ? [-18, 6, 21] : [-12, 12]) { w.C(x, y, z1 - 0.3, 0.6, 1.1, 0.4, 'metal', { color: '#7b8780' }); K.glow(x - 0.1, y + 0.9, z1 - 0.52, x - 0.04, y + 0.96, z1 - 0.5, '#40ff70', 1.2); }
  };
  gallery(GAL_UP, '上段監査廊'); gallery(GAL_LO, '下段監査廊');
  w.lootAt('toolbox', -24, GAL_UP, 33.6); w.lootAt('jacket', 10, GAL_UP, 33.7); w.lootAt('crate', 24, GAL_UP, 33.5, PI / 2); w.lootAt('medcase', -8, GAL_UP, 33.7);
  w.lootAt('toolbox', 26, GAL_LO, 33.6); w.lootAt('crate', -25, GAL_LO, 33.5, PI / 2); w.lootAt('jacket', 14, GAL_LO, 33.7);
  // ---- adits: lower gallery → toe portals
  for (const s of [-1, 1]) {
    const cx = s * ADIT_X, zp = 13.2, y = GAL_LO, h = 2.4;
    w.B(cx - 1.4, y, zp, cx - 1, y + h + 0.4, GAL.z0 - 0.4, 'dm_mossy', { color: '#b7b5a8' }); w.B(cx + 1, y, zp, cx + 1.4, y + h + 0.4, GAL.z0 - 0.4, 'dm_mossy', { color: '#b7b5a8' });
    w.B(cx - 1.4, y - 0.4, zp, cx + 1.4, y, GAL.z0 - 0.4, 'dm_conc', { color: '#9a988c' }); w.B(cx - 1, y + h, zp, cx + 1, y + h + 0.4, GAL.z0 - 0.4, 'dm_mossy', { color: '#a9a79b' });
    w.B(cx - 1.4, y + 2.15, GAL.z0 - 0.4, cx + 1.4, y + GAL.h + 0.4, GAL.z0, 'dm_mossy', { color: '#b7b5a8' });   // lintel in the gallery wall
    // portal frame standing proud of the face
    w.B(cx - 1.9, y - 0.4, zp - 1.2, cx - 1, y + 3.2, zp + 2.6, 'dm_conc', { color: CONC }); w.B(cx + 1, y - 0.4, zp - 1.2, cx + 1.9, y + 3.2, zp + 2.6, 'dm_conc', { color: CONC });
    w.B(cx - 1.9, y + 2.4, zp - 1.2, cx + 1.9, y + 3.2, zp + 2.6, 'dm_conc', { color: CONC });
    K.sign('監査廊', cx, y + 2.8, zp - 1.22, 'n', 1.3, 0.4, { bg: '#3d3a34', fg: '#d8cfa8', sub: '下段監査廊 横坑' });
    K.sign('立入禁止', cx + 1.45, y + 1.5, zp - 1.22, 'n', 0.6, 0.6, { bg: '#f1eee2', fg: '#1a1a1a', style: 'danger' });
    for (let z = zp + 3; z < GAL.z0 - 1; z += 5.5) { K.glow(cx - 0.15, y + h - 0.1, z, cx + 0.15, y + h - 0.05, z + 0.1, '#ffd9a0', 1.4); }
    (w.rooms ||= []).push({ x0: cx - 1, z0: zp + 4, x1: cx + 1, z1: zp + 13, y0: y, h });
    St.tube([[cx - 0.85, y + 0.3, zp], [cx - 0.85, y + 0.3, GAL.z0]], 0.08, '#6a5a4a', 6);
    // steps from the portal sill down to the apron
    for (let i = 0; i < 5; i++) Cn.box(cx - 1.3, 1.6, zp - 1.2 - (i + 1) * 0.5, cx + 1.3, y - i * 0.4, zp - 1.2 - i * 0.5, '#b0ada2', 'b');
    for (const r of [cx - 1.3, cx + 1.3]) K.rail([[r, y, zp - 1.2], [r, TOE + 0.1, zp - 4]], { collide: false, color: RAILC, step: 1.4 });
  }
  // ---- gauge room (red card): the deepest room of the dam, north of the lower gallery
  addLockedRoom(w, {
    id: 'dm_gauge', name: '計測室', key: 'kc_dm_gauge',
    x0: GAUGE.x0, z0: GAUGE.z0, x1: GAUGE.x1, z1: GAUGE.z1 - 0.2, y0: GAL_LO, h: 2.6, t: 0.4, mat: 'dm_mossy', floor: true,
    door: { side: 's', at: -2, w: 1.2, h: 2.1, color: '#5a4038' },
    loot: [
      { type: 'safe', x: GAUGE.x0 + 0.9, z: GAUGE.z0 + 0.8, rot: PI / 2 }, { type: 'military', x: GAUGE.x1 - 1.2, z: GAUGE.z0 + 0.9 }, { type: 'weaponbox', x: GAUGE.x1 - 1.0, z: GAUGE.z0 + 3.2, rot: PI / 2 },
      { type: 'computer', x: GAUGE.x0 + 3.2, y: GAL_LO + 0.8, z: GAUGE.z0 + 0.7 }, { type: 'crate', table: 'lk_cache', x: GAUGE.x0 + 1, z: GAUGE.z0 + 3.6 }, { type: 'medcase', table: 'lk_cache', x: GAUGE.x0 + 5.6, z: GAUGE.z0 + 0.7 },
    ],
    props: () => {
      w.B(GAUGE.x0 + 2.2, GAL_LO, GAUGE.z0 + 0.3, GAUGE.x0 + 4.4, GAL_LO + 0.8, GAUGE.z0 + 1.1, 'metal', { color: '#6f7a74' });
      St.cyl(GAUGE.x0 + 5, GAL_LO, GAUGE.z0 + 2.9, 0.3, 2.6, '#8a8f8c', { seg: 10 });   // plumb-line casing
      K.sign('プラムライン計測室', -2, GAL_LO + 2.35, GAUGE.z1 - 0.38, 'n', 1.4, 0.26, { bg: '#e9e6da', fg: '#1b2a3a' });
      K.glow(GAUGE.x0 + 3, GAL_LO + 2.5, GAUGE.z0 + 2.6, GAUGE.x0 + 4.2, GAL_LO + 2.56, GAUGE.z0 + 2.8, '#ffe0b0', 1.6);
    },
  });

  // ============================================================ intake tower + footbridge
  {
    const { x, z, r } = INTAKE, top = CREST + 0.3;
    Cn.cyl(x, 6, z, r, top - 6.3, CONC, { seg: 16 });
    St.cyl(x, top - 0.3, z, r + 0.5, 0.3, '#8a8f8c', { seg: 16 });
    w.B(x - r * 0.72, 8, z - r * 0.72, x + r * 0.72, top - 0.3, z + r * 0.72, 'concrete', { visible: false });
    w.B(x - r - 0.3, top - 0.3, z - r - 0.3, x + r + 0.3, top, z + r + 0.3, 'concrete', { visible: false });
    // machine house (gate hoist) on top
    w.shell(x - 2.2, z - 1.6, x + 2.2, z + 2.2, top, 2.7, { t: 0.2, mat: 'dm_conc', floor: false, ops: { n: [{ at: x, w: 1.0, y1: 2.05 }], s: [{ at: x, w: 1.6, y0: 1.0, y1: 1.9 }], e: [{ at: z + 0.3, w: 1.4, y0: 1.0, y1: 1.9 }], w: [{ at: z + 0.3, w: 1.4, y0: 1.0, y1: 1.9 }] }, roofMat: 'dm_conc' });
    w.C(x + 1.1, top, z + 1.2, 1.2, 1.3, 1.0, 'metal', { color: '#6f7a74' }); w.lootAt('toolbox', x - 1.4, top, z + 1.5); w.lootAt('jacket', x + 1.1, top + 1.3, z + 1.2);
    K.sign('取水塔', x, top + 2.4, z - 1.72, 'n', 1.0, 0.3, { bg: '#3d3a34', fg: '#d8cfa8' });
    const ring = []; for (let i = 0; i <= 16; i++) { const a = PI / 2 + 0.3 + (i / 16) * (PI * 2 - 0.6); ring.push([x + Math.cos(a) * (r + 0.4), top, z - Math.sin(a) * (r + 0.4)]); }
    K.rail(ring, { color: RAILC, collide: false, step: 1.5 });
    for (let i = 0; i < 14; i++) { const a = (i / 14) * PI * 2; if (Math.sin(a) < -0.85) continue; w.C(x + Math.cos(a) * (r + 0.4), top, z + Math.sin(a) * (r + 0.4), 0.9, 1.1, 0.9, 'metal', { visible: false, noBullet: true, noNav: true }); }
    // drawdown ring on the shaft
    for (const [y0, y1, col] of [[LAKE + 0.4, HWL, '#ded8c6'], [LAKE - 0.3, LAKE + 0.4, '#646256']]) So.cyl(x, y0, z, r + 0.02, y1 - y0, col, { seg: 16, caps: false });
    // footbridge from the crest (steel beams, grating, rails)
    const bz0 = DAM.z1, bz1 = z - r + 0.4;
    w.B(x - 0.8, top - 0.5, bz0, x + 0.8, top - 0.3 + 0.3, bz1, 'metal', { color: '#6a726d' });
    for (const s of [-0.8, 0.8]) { St.bar([x + s, top - 0.75, bz0], [x + s, top - 0.75, bz1], 0.14, STEEL, 0.5); K.rail([[x + s, top, bz0 - 0.3], [x + s, top, bz1]], { color: RAILC }); }
  }
}
