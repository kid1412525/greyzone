// ============================================================
// GREYZONE — 灰浦港: the stranded cargo ship 「第八灰浦丸」 (called from harbor.js).
//  main deck (DECK): poop deck, deckhouse level 1 (corridor, mess, stairwell), two cargo hatches,
//    mast house + derricks, forecastle. Two gangway ramps from the quay (harbor-port.js).
//  deckhouse level 2: radio room, officer's cabin, the captain's cabin (red keycard room).
//  deckhouse level 3: wheelhouse + boat deck with the funnel.
//  lower deck (HOLD): engine room, aft hold, fore hold (hull breach to the tidal flat).
// The lower deck is terrain (harborHeight) + a collision lid = the main deck above it.
// ============================================================
import { addLockedRoom } from '../doors.js';
import { makeTools } from './harbor-port.js';
import { DECK, HOLD, SHIP, LOWER, HATCH, STAIR_H2, STAIR_ENG, BREACH } from './harbor.js';

const PI = Math.PI, NC = { collide: false };
let BLACK = '#26282b', BUFF = '#b99a5a';
const BOOT = '#6a2a22', WHITE = '#d9d7cc', LINING = '#6b5a4c';

/** rect minus several holes (holes may stick out of the rect) */
function minusAll(r, holes) {
  let list = [r];
  for (const h of holes) {
    const next = [];
    for (const q of list) {
      const x0 = Math.max(q.x0, h.x0), x1 = Math.min(q.x1, h.x1), z0 = Math.max(q.z0, h.z0), z1 = Math.min(q.z1, h.z1);
      if (x0 >= x1 || z0 >= z1) { next.push(q); continue; }
      if (z0 > q.z0) next.push({ x0: q.x0, z0: q.z0, x1: q.x1, z1: z0 });
      if (z1 < q.z1) next.push({ x0: q.x0, z0: z1, x1: q.x1, z1: q.z1 });
      if (x0 > q.x0) next.push({ x0: q.x0, z0, x1: x0, z1 });
      if (x1 < q.x1) next.push({ x0: x1, z0, x1: q.x1, z1 });
    }
    list = next;
  }
  return list;
}

export function buildShip(w, K, rt) {
  BLACK = w.props.on ? '#8a9294' : '#26282b'; BUFF = w.props.on ? '#a38c62' : '#b99a5a';      // under the photo of painted steel
  const T = makeTools(w, K);
  hull(w, K, T, rt);
  deck(w, K, T);
  deckhouse(w, K, T);
  lower(w, K, T, rt);
}

// ------------------------------------------------------------ hull, bulwarks, deck plating
function hull(w, K, T, rt) {
  const S = SHIP, zc = S.zc, Y0 = -4.2, BW = DECK + 1.0;
  const hb = (x0, y0, z0, x1, y1, z1, color = BLACK) => w.B(x0, y0, z0, x1, y1, z1, 'hb_hull', { color, surface: 'metal', uvs: 0.3 });
  // parallel body (x −6 … 58): lower hull 1 m thick (= walls of the lower deck), thin bulwark above the deck
  hb(S.x0, Y0, 10, 58, DECK, 11);                                       // quay side
  hb(S.x0, Y0, 23, BREACH.x0, DECK, 24); hb(BREACH.x1, Y0, 23, 58, DECK, 24);   // basin side, around the breach
  hb(BREACH.x0, Y0, 23, BREACH.x1, HOLD - 0.02, 24); hb(BREACH.x0, HOLD + 2.4, 23, BREACH.x1, DECK, 24);
  hb(S.x0, Y0, 11, S.x0 + 0.4, BW, 23);                                 // transom
  for (const [a, b] of [[S.x0, 16], [19, 35], [38, 58]]) hb(a, DECK, 10, b, BW, 10.3);       // bulwark with the two gangway gates
  hb(S.x0, DECK, 23.7, 58, BW, 24);
  // red boot-topping band + rust skin just proud of the plating (visual)
  for (const [z, x0, x1] of [[9.98, S.x0, 58], [24.0, S.x0, BREACH.x0], [24.0, BREACH.x1, 58]]) w.B(x0, Y0, z, x1, -0.9, z + 0.02, 'hb_hull', { collide: false, color: BOOT });   // (not across the breach: one walks in there)
  if (w.props.on) {   // belting, sheer strake, plate seams, scuppers with their rust, load line
    for (const [z, o] of [[10, -1], [24, 1]]) {
      const gaps = z === 10 ? [[S.x0, 15.95], [19.05, 34.95], [38.05, 58]] : [[S.x0, 58]], f = z + o * 0.012;
      K.rod([S.x0, DECK - 0.14, z + o * 0.02], [58, DECK - 0.14, z + o * 0.02], 0.075, 0.075, '#3c4245'); for (const [a, b] of gaps) K.rod([a, BW + 0.02, z - o * 0.12], [b, BW + 0.02, z - o * 0.12], 0.07, 0.07, '#54524c');
      for (const y of z === 10 ? [0.35] : [0.35, -0.9, -2.2]) for (const [a, b] of y < 0 ? [[S.x0, BREACH.x0], [BREACH.x1, 58]] : [[S.x0, 58]]) K.bar([a, y, f], [b, y, f], 0.026, '#4e575b');
      for (let x = S.x0 + 5.5, i = 0; x < 58; x += 5.6, i++) { if (z === 24 && x > BREACH.x0 - 0.6 && x < BREACH.x1 + 0.6) continue; K.bar([x, z === 10 ? 0 : -3.6, f], [x, DECK - 0.2, f], 0.024, '#4e575b'); const X = x + 2.4; if (gaps.some(([a, b]) => X > a + 0.6 && X < b - 0.6)) { w.B(X - 0.22, DECK + 0.03, z + (o < 0 ? -0.02 : 0), X + 0.22, DECK + 0.15, z + (o < 0 ? 0 : 0.02), 'paint', { collide: false, color: '#17181a' }); w.traces.wall('drip_' + 'ab'[i % 2], 'x', z + o * 0.02, X - 0.3, X + 0.35, z === 10 ? 0.02 : -2.6, DECK + 0.05, o, 0.95, { flip: i % 3 === 0 }); w.traces.wall('rust', 'x', z + o * 0.02, X - 0.16, X + 0.16, 0.1, DECK + 0.04, o, 0.9); } }
      w.traces.leak('x', z + o * 0.03, S.x0, z === 24 ? BREACH.x0 - 0.5 : 58, z === 10 ? 0 : -2.4, DECK - 0.1, o, 0.9);
      if (z === 24) { w.traces.leak('x', z + 0.03, BREACH.x1 + 0.5, 58, -2.4, DECK - 0.1, o, 0.9); for (let x = S.x0; x < 57; x += 2.4) { const q = w.hash(x, 24); if (!(x > BREACH.x0 - 2.4 && x < BREACH.x1)) w.traces.wall(q < 0.5 ? 'moss_a' : 'moss_b', 'x', 24.05, x, x + 2.5, -1.5, -0.62, 1, 0.75, { flip: q < 0.25 }); } }
    }
  }
  // jagged plates around the breach
  for (const [x, a] of [[BREACH.x0, -0.5], [BREACH.x1, 0.5]]) K.quad([x, HOLD, 24.02], [x + a, HOLD + 1.2, 24.5], [x + a * 0.4, HOLD + 2.5, 24.3], [x, HOLD + 2.4, 24.02], '#4a2a20');
  K.quad([BREACH.x0, HOLD + 2.4, 24.02], [BREACH.x0 + 1.4, HOLD + 2.9, 24.6], [BREACH.x1 - 1, HOLD + 2.7, 24.4], [BREACH.x1, HOLD + 2.4, 24.02], '#4a2a20');
  // bow: stepped plan (matches inShip in harbor.js), raised bulwark
  const seg = [[58, 62, 5.6], [62, 65, 4], [65, 67, 2.4], [67, 68, 1]];
  let prev = 7;
  for (const [x0, x1, hw] of seg) {
    hb(x0 - 0.4, Y0, zc - prev, x0, BW + 0.3, zc - hw + 0.4); hb(x0 - 0.4, Y0, zc + hw - 0.4, x0, BW + 0.3, zc + prev);   // step faces
    hb(x0, Y0, zc - hw, x1, BW + 0.3, zc - hw + 0.4); hb(x0, Y0, zc + hw - 0.4, x1, BW + 0.3, zc + hw);
    w.B(x0, DECK - 0.04, zc - hw + 0.4, x1, DECK, zc + hw - 0.4, 'hb_deck', { collide: false, color: '#7a4a3a' });
    prev = hw;
  }
  hb(67.6, Y0, zc - 1, 68, BW + 0.3, zc + 1);
  // deck plating: collision lid over the lower deck (minus hatches / stair holes), visual plates elsewhere
  const holes = [...HATCH, STAIR_H2, STAIR_ENG];
  for (const q of minusAll(LOWER, holes)) w.B(q.x0, DECK - 0.25, q.z0, q.x1, DECK, q.z1, 'hb_deck', { color: '#7a4a3a', surface: 'metal' });
  w.B(S.x0 + 0.4, DECK - 0.04, 11, LOWER.x0, DECK, 23, 'hb_deck', { collide: false, color: '#7a4a3a' });
  w.B(LOWER.x1, DECK - 0.04, 11, 58, DECK, 23, 'hb_deck', { collide: false, color: '#7a4a3a' });
  for (const h of holes) rt.navMasks.push({ x0: h.x0 - 0.3, z0: h.z0 - 0.3, x1: h.x1 + 0.3, z1: h.z1 + 0.3 });
  // name on the bow and the transom, draught marks
  K.sign('第八灰浦丸', 52, 0.2, 24, 's', 6, 0.8, { bg: w.props.on ? '#50585b' : '#26282b', fg: '#e8e4d6', off: 0.04 });
  K.sign('第八灰浦丸', S.x0, 0.6, zc, 'w', 5, 0.7, { bg: w.props.on ? '#50585b' : '#26282b', fg: '#e8e4d6', sub: 'HAIURA', off: 0.04 });
  // mooring lines to the quay bollards, tyre fenders
  for (const [x, bx] of [[-4, -17.5], [57, 66.5]]) K.bar([x, DECK + 0.9, 10.1], [bx, 0.55, 9.2], 0.07, '#8a7a5a');
  // anchor chain down to the mud at the bow
  K.bar([66.5, DECK + 0.6, zc + 2.4], [69.5, -2.4, zc + 6], 0.12, '#3a2a22');
}

// ------------------------------------------------------------ weather deck: hatches, companionway, mast house, forecastle
function deck(w, K, T) {
  const zc = SHIP.zc;
  // hatch coamings (0.9 m) around both openings
  for (const h of HATCH) {
    w.B(h.x0 - 0.3, DECK, h.z0 - 0.3, h.x1 + 0.3, DECK + 0.9, h.z0, 'hb_hull', { color: BUFF, surface: 'metal' });
    w.B(h.x0 - 0.3, DECK, h.z1, h.x1 + 0.3, DECK + 0.9, h.z1 + 0.3, 'hb_hull', { color: BUFF, surface: 'metal' });
    w.B(h.x0 - 0.3, DECK, h.z0, h.x0, DECK + 0.9, h.z1, 'hb_hull', { color: BUFF, surface: 'metal' });
    w.B(h.x1, DECK, h.z0, h.x1 + 0.3, DECK + 0.9, h.z1, 'hb_hull', { color: BUFF, surface: 'metal' });
  }
  // hatch boards left stacked beside the fore hatch, torn tarpaulin over a corner of the aft one
  for (let i = 0; i < 4; i++) w.B(38.2, DECK + i * 0.16, 14.4, 40.0, DECK + 0.14 + i * 0.16, 19.6, 'wood', i ? NC : {});
  K.quad([33.3, DECK + 0.95, 13.7], [33.3, DECK + 0.95, 17], [30, DECK + 0.6, 17.4], [29.4, DECK + 0.95, 13.7], '#4a5a44');
  // companionway to the aft hold: stairs + guard rails (open at the top, north end)
  w.stairs((STAIR_H2.x0 + STAIR_H2.x1) / 2, STAIR_H2.z1, 'n', 1.6, DECK - HOLD, HOLD, 'metal');
  w.B(STAIR_H2.x0 - 0.2, DECK, STAIR_H2.z0, STAIR_H2.x0, DECK + 0.9, STAIR_H2.z1 + 0.2, 'hb_hull', { color: BUFF, surface: 'metal' });
  w.B(STAIR_H2.x1, DECK, STAIR_H2.z0, STAIR_H2.x1 + 0.2, DECK + 0.9, STAIR_H2.z1 + 0.2, 'hb_hull', { color: BUFF, surface: 'metal' });
  w.B(STAIR_H2.x0, DECK, STAIR_H2.z1, STAIR_H2.x1, DECK + 0.9, STAIR_H2.z1 + 0.2, 'hb_hull', { color: BUFF, surface: 'metal' });
  K.sign('後部船倉', 19, DECK + 0.55, STAIR_H2.z1 + 0.2, 's', 1.5, 0.25, { bg: BUFF, fg: '#1a1a1a' });
  // mast house between the hatches + derrick post with two booms
  w.B(35.5, DECK, 15.5, 38.5, DECK + 2.4, 18.5, 'hb_hull', { color: WHITE, surface: 'metal' });
  K.cyl(37, DECK + 2.4, zc, 0.4, 11, BUFF, { seg: 8, rTop: 0.25 }); K.bar([35.6, DECK + 12, zc], [38.4, DECK + 12, zc], 0.14, BUFF);
  K.bar([36.6, DECK + 3.2, zc], [26, DECK + 7.5, zc - 1.5], 0.26, BUFF); K.bar([37.4, DECK + 3.2, zc], [50, DECK + 9, zc + 1], 0.26, BUFF);
  K.bar([37, DECK + 13, zc], [26, DECK + 7.5, zc - 1.5], 0.04, '#1c1c1c'); K.bar([37, DECK + 13, zc], [50, DECK + 9, zc + 1], 0.04, '#1c1c1c');
  K.bar([50, DECK + 9, zc + 1], [50, DECK + 3, zc + 1], 0.04, '#1c1c1c'); K.cyl(50, DECK + 2.6, zc + 1, 0.16, 0.4, '#2a2c2e', { seg: 6 });
  // the container crane A was lifting, still hanging over the aft hatch
  w.container(27, 16.5, 'x', 6.06, '#b0892e', 8.2);
  for (const [dx, dz] of [[-2.6, -1], [2.6, -1], [-2.6, 1], [2.6, 1]]) K.bar([27 + dx, 10.8, 16.5 + dz], [27 + dx * 0.4, 10.8 + 0.2, 16.5 + dz], 0.04, '#1c1c1c');
  // winches, ventilator cowls, deck cargo
  // (the 3.4 m side decks are the bots' only lanes fore and aft: keep everything out of them)
  for (const [x, z] of [[37, 14.9], [37, 19.1]]) { w.C(x, DECK, z, 1.2, 0.8, 1.0, 'metal'); K.cyl(x - 0.5, DECK + 0.5, z, 0.32, 1.0, '#3a3d40', { axis: 'x', seg: 8 }); }
  for (const [x, z] of [[16.4, 23.2], [34.2, 23.2], [54.6, 10.8], [20.4, 10.8]]) { K.cyl(x, DECK, z, 0.28, 1.5, WHITE, { seg: 8 }); K.cyl(x, DECK + 1.5, z, 0.42, 0.5, WHITE, { seg: 8, rTop: 0.5 }); w.C(x, DECK, z, 0.6, 1.9, 0.6, 'metal', { visible: false, noNav: true }); }
  w.C(55.6, DECK, zc, 2.4, 2.4, 2.4, 'paint', { color: '#2f5d7a', surface: 'metal' });   // deck cargo: half-height box in front of the forecastle
  const HB = DECK + 0.62;                                                // top of the stacked hatch boards
  T.crate(39.1, 15.3, 1.0, 1.0, HB); T.crate(39.1, 18.5, 1.1, 1.1, HB); T.crate(39.15, 17.2, 1.0, 0.7, HB);
  w.lootAt('crate', 39.1, HB + 1.0, 15.3); w.lootAt('jacket', 39.1, HB + 1.1, 18.5); w.lootAt('toolbox', 37, DECK + 0.8, 14.9);
  // poop deck: mooring winch, bitts, crates
  w.C(-4.6, DECK, zc, 1.4, 0.9, 2.4, 'metal'); K.cyl(-4.6, DECK + 0.55, zc - 1, 0.4, 2.0, '#3a3d40', { axis: 'z', seg: 8 });
  for (const z of [12.2, 21.8]) T.bollard(-4.6, z, DECK);
  T.crate(-2.4, 12.4, 1.1, 1.1, DECK); T.crate(-2.6, 21.6, 1.2, 0.8, DECK); w.lootAt('crate', -2.6, DECK + 0.8, 21.6);
  K.cyl(-5.3, DECK + 1.0, zc, 0.04, 2.6, '#8a8d8f', { seg: 5 }); K.quad([-5.3, DECK + 3.5, zc], [-5.3, DECK + 2.9, zc], [-6.3, DECK + 2.9, zc + 0.1], [-6.3, DECK + 3.5, zc + 0.1], '#8a2a22');
  // forecastle: windlass, bitts, foremast, spare anchor
  w.C(60, DECK, zc, 1.6, 1.0, 2.6, 'metal'); K.cyl(60, DECK + 0.6, zc - 1.6, 0.45, 3.2, '#3a3d40', { axis: 'z', seg: 8 });
  for (const z of [zc - 3.4, zc + 3.4]) T.bollard(59, z, DECK);
  K.cyl(63.4, DECK, zc, 0.22, 9, BUFF, { seg: 7, rTop: 0.12 }); w.C(63.4, DECK, zc, 0.5, 2.2, 0.5, 'metal', { visible: false, noNav: true }); K.bar([62.6, DECK + 7.6, zc], [64.2, DECK + 7.6, zc], 0.08, BUFF);
  K.bar([63.4, DECK + 9, zc], [37, DECK + 13.2, zc], 0.03, '#1c1c1c'); K.bar([37, DECK + 13.2, zc], [10, DECK + 12.4, zc], 0.03, '#1c1c1c');
  K.glowBox(63.3, DECK + 9, zc - 0.1, 63.5, DECK + 9.2, zc + 0.1, '#fff0d0');
  w.lootAt('crate', 65, DECK, zc - 0.6, 0.6); w.lootAt('jacket', 61.4, DECK, zc + 2.6);
}

// ------------------------------------------------------------ deckhouse (three levels, stern)
function deckhouse(w, K, T) {
  const x0 = -1, x1 = 15, z0 = 11, z1 = 23, L1 = DECK, L2 = DECK + 3.1, L3 = DECK + 6.2, H = 2.85;
  const port = (at) => ({ at, w: 0.8, y0: 1.2, y1: 1.9 });
  const inner = (axis, fixed, a0, a1, y, doors = []) => w.wall(axis, fixed, a0, a1, y, H, 0.2, 'hb_hull', doors.map((at) => ({ at, w: 2, y0: 0, y1: 2.1 })), { color: '#c9c4b4', surface: 'metal' });
  // ---- level 1: corridor (z 15…18), mess + store (north), stairwell + locker (south)
  T.bld({ x0, z0, x1, z1, y0: L1, h: H, mat: 'hb_hull', color: WHITE, t: 0.25, floor: false, roofColor: '#8a8880', slabMat: 'hb_deck', hole: { x0: 5, z0: 18.2, x1: 9.2, z1: 19.8 },
    doors: { w: [{ at: 16.5, h: 2.1 }], e: [{ at: 16.5, h: 2.1 }] }, wins: { n: [port(1), port(7), port(11)], s: [port(1), port(6), port(12)], e: [port(13), port(21)], w: [port(13), port(21)] } });
  inner('x', 15, x0, x1, L1, [1.5, 9.5]); inner('x', 18, x0, x1, L1, [1.5, 13.5]); inner('z', 3, z0, 15, L1); inner('z', 3, 18, z1, L1);
  w.stairs(5, 19.0, 'e', 1.6, 3.1, L1, 'metal');                                        // up to level 2
  w.stairs(STAIR_ENG.x1, 22.0, 'w', 1.6, DECK - HOLD, HOLD, 'metal');                    // down to the engine room
  T.rail(STAIR_ENG.x0, 21.1, STAIR_ENG.x1 + 0.1, 21.1, L1, 0.95); T.rail(STAIR_ENG.x1 + 0.1, 21.1, STAIR_ENG.x1 + 0.1, 22.8, L1, 0.95);
  K.sign('機関室 ↓', 9, L1 + 0.6, 21.06, 'n', 1.6, 0.27, { bg: BUFF, fg: '#1a1a1a' });
  // mess: long table, benches, galley counter
  T.table(9, 13, 4.4, 1.2, L1, 0.78); w.B(4.4, L1, 11.3, 6, L1 + 0.9, 12); w.C(13.8, L1, 11.8, 1.8, 0.9, 0.8, 'metal'); w.C(14.3, L1, 13.6, 0.7, 1.9, 1.4, 'paint', { color: '#c9d0d2', surface: 'metal' });
  w.lootAt('jacket', 8, L1 + 0.78, 13); w.lootAt('medcase', 13.8, L1 + 0.9, 11.8); w.lootAt('crate', 4.2, L1, 14.1);
  w.C(-0.2, L1, 12.6, 0.8, 1.8, 2.4, 'metal'); w.lootAt('toolbox', 1.9, L1, 11.8); w.lootAt('crate', 1.6, L1, 13.8, 0.4);
  w.C(-0.3, L1, 20.6, 0.7, 1.9, 3.6, 'paint', { color: '#5a6068', surface: 'metal' }); w.lootAt('jacket', 1.8, L1, 22); w.lootAt('weaponbox', 1.6, L1, 19);
  w.lootAt('crate', 14, L1, 22.2);
  // ---- level 2: cabin corridor, radio room, officer's cabin, stairwell, captain's cabin (locked)
  T.bld({ x0, z0, x1, z1, y0: L2, h: H, mat: 'hb_hull', color: WHITE, t: 0.25, floor: false, roofColor: '#8a8880', slabMat: 'hb_deck', hole: { x0: 8.8, z0: 21.2, x1: 13, z1: 22.8 },
    wins: { n: [port(2), port(8), port(12)], s: [port(1), port(6)], e: [port(13), port(16.5), port(21)], w: [port(13), port(16.5), port(21)] } });
  inner('x', 15, x0, 5, L2, [1.5]); inner('x', 18, x0, x1, L2, [1.5, 13.5]); inner('z', 3, 18, z1, L2);
  T.rail(5, 19.9, 9.2, 19.9, L2, 0.95); T.rail(4.95, 18.2, 4.95, 19.9, L2, 0.95);
  w.stairs(13, 22.0, 'w', 1.6, 3.1, L2, 'metal');                                       // up to the bridge
  T.table(0.2, 12, 1.0, 1.6, L2); w.C(4.3, L2, 13, 0.6, 1.7, 2.6, 'paint', { color: '#3a4046', surface: 'metal' });
  w.lootAt('computer', 0.2, L2 + 0.8, 12); w.lootAt('filing', 3.2, L2, 11.5); w.lootAt('jacket', 0.4, L2, 14.2);
  w.C(0, L2, 21.8, 1.9, 0.5, 1.0, 'paint', { color: '#5a4a4a' }); w.lootAt('jacket', 0, L2 + 0.5, 21.8); w.lootAt('medcase', 2.2, L2, 18.8); w.lootAt('crate', 14.2, L2, 19);
  addLockedRoom(w, {
    id: 'hb_captain', name: '船長室', key: 'kc_hb_capt',
    x0: 5, z0: 11, x1: 15, z1: 15, y0: L2, h: H, t: 0.2, walls: 'sw', roof: false, floor: false, mat: 'hb_hull',
    door: { side: 's', at: 9.5, w: 1.2, h: 2.1, color: '#6a3a2a' },
    loot: [   // tier 3 (赤): the smuggler captain's hoard
      { type: 'safe', table: 'lk_safe', x: 14.3, z: 11.7, rot: -PI / 2 }, { type: 'safe', table: 'lk_safe', x: 14.3, z: 12.8, rot: -PI / 2 },
      { type: 'military', table: 'lk_military', x: 6.2, z: 11.8 }, { type: 'weaponbox', table: 'lk_weapons', x: 11.4, z: 11.6 },
      { type: 'filing', x: 5.6, z: 14.2, rot: PI / 2 }, { type: 'crate', table: 'lk_cache', x: 13.8, z: 14.3 },
    ],
    props: () => { T.table(8.6, 12, 2.0, 1.0, L2, 0.78, '#5a3a2a'); w.B(5.3, L2 + 1.6, 11.2, 8.2, L2 + 1.66, 11.6, 'wood', NC); },
  });
  // iron bars over the three portholes of that cabin: the red card is the only way in (rounds pass between them)
  for (const [ax, c] of [['x', 8], ['x', 12], ['z', 13]]) {
    for (const o of [-0.24, 0, 0.24]) { const x = ax === 'x' ? c + o : 15.07, z = ax === 'x' ? 10.93 : c + o; K.bar([x, L2 + 1.12, z], [x, L2 + 1.98, z], 0.04, '#3a3f42'); }
    for (const h of [1.16, 1.94]) K.bar(ax === 'x' ? [c - 0.46, L2 + h, 10.93] : [15.07, L2 + h, c - 0.46], ax === 'x' ? [c + 0.46, L2 + h, 10.93] : [15.07, L2 + h, c + 0.46], 0.05, '#3a3f42');
    if (ax === 'x') w.B(c - 0.4, L2 + 1.2, 10.9, c + 0.4, L2 + 1.9, 10.96, 'metal', { visible: false, noNav: true, noBullet: true }); else w.B(15.04, L2 + 1.2, c - 0.4, 15.1, L2 + 1.9, c + 0.4, 'metal', { visible: false, noNav: true, noBullet: true });
  }
  (w.rooms ||= []).push({ x0: 5, z0: 11, x1: 15, z1: 15, y0: L2, h: H });
  // ---- level 3: wheelhouse (x 5…15) + open boat deck aft with the funnel
  T.bld({ x0: 5, z0, x1, z1, y0: L3, h: 2.6, mat: 'hb_hull', color: WHITE, t: 0.25, floor: false, roofColor: '#8a8880', slabMat: 'hb_deck',
    doors: { w: [{ at: 16.5, h: 2.1 }] }, wins: { e: [{ at: 14, w: 4, y0: 1.0, y1: 2.0 }, { at: 20, w: 4, y0: 1.0, y1: 2.0 }], n: [{ at: 8, w: 3, y0: 1.0, y1: 2.0 }, { at: 12.5, w: 3, y0: 1.0, y1: 2.0 }], s: [{ at: 12, w: 3, y0: 1.0, y1: 2.0 }] } });
  T.rail(8.8, 21.1, 13.1, 21.1, L3, 0.95); T.rail(13.1, 21.1, 13.1, 22.8, L3, 0.95);
  w.B(13.9, L3, 12.4, 14.6, L3 + 1.0, 21.6, 'paint', { color: '#3a4046', surface: 'metal' }); K.cyl(13.4, L3 + 0.9, 17, 0.45, 0.08, '#6a4a2a', { axis: 'x', seg: 10 }); K.bar([13.4, L3 + 0.9, 17], [13.95, L3 + 0.9, 17], 0.07, '#4a4a46');
  T.table(6.2, 13, 1.2, 2.4, L3, 0.85);
  w.lootAt('computer', 14.2, L3 + 1.0, 14); w.lootAt('jacket', 6.2, L3 + 0.85, 13); w.lootAt('weaponbox', 7, L3, 22.3); w.lootAt('filing', 5.7, L3, 19.6, PI / 2);
  T.rail(-1.2, 10.8, 5, 10.8, L3); T.rail(-1.2, 23.2, 5, 23.2, L3); T.rail(-1.2, 10.8, -1.2, 23.2, L3);
  K.cyl(1.8, L3, 17, 1.3, 4.6, BUFF, { seg: 12 }); K.cyl(1.8, L3 + 3.6, 17, 1.33, 1.0, BLACK, { seg: 12, caps: false }); w.C(1.8, L3, 17, 2.3, 4.6, 2.3, 'metal', { visible: false });
  for (const z of [12.6, 21.4]) { K.cyl(0, L3 + 0.5, z, 0.45, 2.6, '#e8e4d6', { axis: 'x', seg: 8 }); w.B(0, L3, z - 0.45, 2.6, L3 + 0.95, z + 0.45, 'metal', { visible: false }); }
  w.lootAt('crate', 3.6, L3, 12.4, 0.5);
  // mast + radar on the wheelhouse roof, nav lights
  const RY = L3 + 2.85;
  K.cyl(10, RY, 17, 0.14, 5, '#d0d0c8', { seg: 6 }); K.bar([8.6, RY + 3.2, 17], [11.4, RY + 3.2, 17], 0.1, '#d0d0c8'); K.bar([10, RY + 4.2, 16], [10, RY + 4.2, 18], 0.16, '#e8e8e0');
  K.glowBox(15.3, L3 + 2.2, 11.2, 15.4, L3 + 2.35, 11.4, '#30ff60'); K.glowBox(15.3, L3 + 2.2, 22.6, 15.4, L3 + 2.35, 22.8, '#ff3020');
  K.sign('第八灰浦丸', 15.13, L3 + 2.35, 17, 'e', 3.4, 0.4, { bg: WHITE, fg: '#1a1a1a', off: 0.03 });
}

// ------------------------------------------------------------ lower deck: engine room, aft hold, fore hold
function lower(w, K, T, rt) {
  const L = LOWER, H = DECK - 0.25 - HOLD, zc = SHIP.zc;
  w.B(L.x0, HOLD - 0.12, L.z0, L.x1, HOLD, L.z1, 'hb_deck', { collide: false, color: '#6a5a50' });
  w.B(BREACH.x0, HOLD - 0.12, 23, BREACH.x1, HOLD, 24, 'hb_deck', { collide: false, color: '#5a4a40' });
  // end walls (the terrain steps up to deck level behind them) + lining on the hull sides
  w.B(L.x0, HOLD, L.z0, L.x0 + 0.3, DECK - 0.25, L.z1, 'hb_hull', { color: LINING, surface: 'metal' });
  w.B(L.x1 - 0.3, HOLD, L.z0, L.x1, DECK - 0.25, L.z1, 'hb_hull', { color: LINING, surface: 'metal' });
  w.B(L.x0, HOLD, 11, L.x1, DECK - 0.25, 11.03, 'hb_hull', { collide: false, color: LINING });
  w.B(L.x0, HOLD, 22.97, BREACH.x0, DECK - 0.25, 23, 'hb_hull', { collide: false, color: LINING }); w.B(BREACH.x1, HOLD, 22.97, L.x1, DECK - 0.25, 23, 'hb_hull', { collide: false, color: LINING });
  // bulkheads with 2 m doorways (z 19.5 … 21.5)
  for (const x of [17, 37]) w.wall('z', x, L.z0, L.z1, HOLD, H, 0.3, 'hb_hull', [{ at: 20.5, w: 2, y0: 0, y1: 2.2 }], { color: LINING, surface: 'metal' });
  // frames (ribs) along the sides
  for (let x = 19; x < 55; x += 3) if (Math.abs(x - 37) > 1 && (x < BREACH.x0 - 0.5 || x > BREACH.x1 + 0.5)) for (const z of [11.03, 22.77]) w.B(x, HOLD, z, x + 0.15, DECK - 0.25, z + 0.2, 'hb_hull', { collide: false, color: '#544438' });
  (w.rooms ||= []).push({ x0: 2, z0: 11, x1: 17, z1: 23, y0: HOLD, h: H }, { x0: 17, z0: 11, x1: 21, z1: 23, y0: HOLD, h: H }, { x0: 33, z0: 11, x1: 41, z1: 23, y0: HOLD, h: H }, { x0: 53, z0: 11, x1: 56, z1: 23, y0: HOLD, h: H });
  // ---- engine room
  w.B(5, HOLD, 13.4, 12.4, HOLD + 1.9, 17.6, 'metal'); w.B(5.6, HOLD + 1.9, 14, 11.8, HOLD + 2.3, 17, 'rust');
  for (let i = 0; i < 4; i++) K.cyl(6.4 + i * 1.5, HOLD + 2.3, 15.5, 0.3, 0.5, '#3a3d40', { seg: 8 });
  K.cyl(13.6, HOLD, 12.6, 0.7, 1.8, '#3a6a4a', { seg: 10 }); w.C(13.6, HOLD, 12.6, 1.3, 1.8, 1.3, 'metal', { visible: false });
  w.B(2.3, HOLD, 11.2, 4.4, HOLD + 0.9, 12, 'wood'); w.C(15.6, HOLD, 16, 1.0, 1.9, 2.6, 'paint', { color: '#5a6068', surface: 'metal' });
  for (const y of [HOLD + 2.5, HOLD + 2.8]) K.bar([2.4, y, 18.4], [16.8, y, 18.4], 0.14, '#7a5a3a');
  K.bar([12, HOLD + 2.3, 15.5], [12, DECK - 0.3, 15.5], 0.3, '#2a2c2e');
  w.lootAt('toolbox', 3, HOLD + 0.9, 11.6); w.lootAt('toolbox', 14.6, HOLD, 22.2); w.lootAt('crate', 3.2, HOLD, 19.4); w.lootAt('jacket', 4, HOLD + 0.9, 11.6); w.lootAt('medcase', 15.6, HOLD + 1.9, 16);
  // ---- aft hold: two containers under the hatch, crate rows
  w.container(27, 15.6, 'x', 6.06, '#7a3b2e', HOLD); w.container(26, 18.6, 'x', 6.06, '#3d6b4a', HOLD, true);
  w.lootAt('military', 24.4, HOLD + 0.06, 18.6, PI / 2); w.lootAt('crate', 27, HOLD + 0.06, 18.5);
  for (const [x, z, s, h] of [[22, 12.2, 1.4, 1.4], [23.5, 12.1, 1.2, 0.9], [34.6, 12.4, 1.5, 1.5], [35, 14.2, 1.2, 1.0], [31.5, 21.8, 1.4, 1.2], [35.4, 17.4, 1.2, 1.2]]) T.crate(x, z, s, h, HOLD);
  w.lootAt('weaponbox', 33, HOLD, 12.2); w.lootAt('crate', 23.5, HOLD + 0.9, 12.1); w.lootAt('crate', 35.6, HOLD, 22.2, 0.3); w.lootAt('jacket', 31.5, HOLD + 1.2, 21.8);
  // ---- fore hold: silt and water from the breach, cargo pushed against the bulkhead, a climb out through the hatch
  w.B(43, HOLD, 19.4, 51.4, HOLD + 0.03, 22.9, 'paint', { collide: false, color: '#1c2a2e' });
  T.crate(42.1, 15, 1.5, 1.5, HOLD); w.C(41.9, HOLD, 16.6, 1.5, 3.0, 1.5, 'wood');
  w.container(51.5, 12.6, 'x', 6.06, '#2a4a5a', HOLD); T.crate(39.4, 12.2, 1.4, 1.3, HOLD); T.crate(39.2, 16.6, 1.2, 1.0, HOLD); T.crate(54.2, 17, 1.4, 1.4, HOLD); T.crate(54.4, 21.4, 1.2, 0.9, HOLD);
  T.drum(38.2, 22.2, '#6a3a2a', HOLD); T.drum(38.9, 22.5, '#3a5a6a', HOLD);
  w.lootAt('military', 46, HOLD, 12.6); w.lootAt('weaponbox', 53.6, HOLD, 14.6, PI / 2); w.lootAt('crate', 39.4, HOLD + 1.3, 12.2); w.lootAt('medcase', 54.4, HOLD + 0.9, 21.4); w.lootAt('crate', 40.2, HOLD, 22, 0.5);
  // work lamps on the bulkheads
  for (const [x, z] of [[17.3, 14], [36.7, 14], [37.3, 14], [55.6, 17]]) K.glowBox(x - 0.08, HOLD + 2.4, z - 0.25, x + 0.08, HOLD + 2.55, z + 0.25, '#ffd9a0');
  rt.lowPois = [{ x: 14, z: 20 }, { x: 4, z: 20.2 }, { x: 14.5, z: 19 }, { x: 22, z: 21.5 }, { x: 30, z: 12.4 }, { x: 34, z: 20 }, { x: 40, z: 20.5 }, { x: 47, z: 17 }, { x: 52, z: 20 }, { x: 46, z: 14.6 }];
}
