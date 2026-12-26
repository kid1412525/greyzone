// ============================================================
// GREYZONE — 旧第七物流区画: what happened here (人がいた跡).
//
// The zone was cleared in one evening: 「全員 北へ」. Every place tells its own part of it through what was left —
//   北検問所    the queue that never got through: luggage by the bus, relief goods under the canopy, shots at the guard booth
//   管理棟      files pulled off the shelves, papers burnt in a bin, chairs knocked over on the way out
//   中央倉庫    relief supplies being handed out when it stopped      B棟   the evacuees' luggage, never forwarded
//   貨物駅      people waiting for a train that was cancelled         給油所 cans queuing at dry pumps, the shop looted
//   駐屯地      radio still on the table, documents on the fire       C棟1  somebody stayed behind and lived here
// Looks only (no colliders): low things anywhere, everything taller right next to a wall, a car or a shelf, where nobody can stand.
// Called through World.dressing after the cover pass; positions are fixed, small turns come from World.hash.
// ============================================================
import * as THREE from 'three';
import { terrainH } from '../terrain.js';
import { propBox } from '../prop-models.js';
import { drawnH } from './traces.js';
import { lampSpots } from '../indoor-lights.js';
import { stencils } from './lettering.js';

const PI = Math.PI;

/** Numbers and words painted on walls, posts and doors: one reads off them where one stands. */
function markings(w) {
  const L = [], S = (t, x, y, z, f, h, o) => L.push({ t, at: [x, y, z], f, h, ...o }), rib = { rib: 0.19 };
  // 中央倉庫: gates, posts of the crane way, the safety board over the northern gate
  S('4', -8.7, 3.0, 22.155, 's', 1.5, rib); S('A棟', 21.6, 4.7, 22.155, 's', 1.7, { ...rib, wear: 0.8 }); S('高さ制限 4.5m', -2, 5.72, 22.155, 's', 0.52, { ...rib, wear: 0.7 }); L.push({ stripes: 4.4, h: 0.24, at: [-4.25, 5.0, 22.26], f: 's', wear: 0.7 }, { stripes: 4.4, h: 0.24, at: [0.25, 5.0, 22.26], f: 's', wear: 0.6, v: 1 });
  for (const [n, x] of [['1', 4.3], ['2', 19.6], ['3', -14.6]]) S(n, x, 3.0, -10.155, 'n', 1.5, rib);
  S('A棟', -27.5, 5.0, -10.155, 'n', 1.7, { ...rib, wear: 0.8 });
  L.push({ t: '安全第一', at: [-2.4, 7.2, -9.70], f: 's', h: 0.62, board: ['#dcdccf', '#1f6b40', '#1f6b40'], cross: 1, wear: 0.7 });
  for (const [a, x] of [['A', -8.5], ['B', 4.5]]) [15, 6, -3].forEach((z, i) => {
    for (const [f, fx, fz] of [['s', 0, 0.172], ['n', 0, -0.172], ['e', 0.172, 0], ['w', -0.172, 0]]) { L.push({ stripes: 0.34, h: 1.0, at: [x + fx, 0.80, z + fz], f, wear: 0.8 }); if (f === 's' || f === 'n') S(a + (i + 1), x + fx, 1.95, z + fz, f, 0.165, { wear: 0.6, off: 0.006 }); }
  });
  // B棟, C棟
  S('B棟', 14.5, 3.0, -37.87, 's', 1.4, { ...rib, wear: 0.8 }); S('B棟', 20.2, 2.8, -52.13, 'n', 1.4, { ...rib, wear: 0.8 });
  for (let i = 0; i < 4; i++) S('C' + (i + 1), -84 + i * 8 + 6.4, 1.32, -23.84, 's', 0.62, { wear: 0.8 }); S('C4', -56, 1.7, -34.205, 'n', 1.1, { ...rib, wear: 0.7 });
  // the crane: what it may lift, on both sides of its bridge
  for (const z of [4, 40]) { S('定格荷重 30.5t', -100.295, 15.05, z, 'e', 0.62, { col: '#1a1a18', wear: 0.7 }); S('定格荷重 30.5t', -103.705, 15.05, z, 'w', 0.62, { col: '#1a1a18', wear: 0.7 }); }
  // the army lorries: number on the tailgate, what they carried on the canvas
  if (w.props.has('miltruck')) for (const [x, y, z, f, no, what] of [[-119.465, 0, -95.2, 'e', '封鎖隊 07-12', '人員輸送'], [36, 0, 13.535, 's', '封鎖隊 07-21', '救援物資'], [161.2, 0, -121.035, 'n', '封鎖隊 07-03', '器材']]) { S(no, x, y + 1.55, z, f, 0.21, { wear: 0.75 }); S(what, x + (f === 'e' ? 0.045 : 0), y + 2.55, z + (f === 's' ? 0.045 : f === 'n' ? -0.045 : 0), f, 0.17, { col: '#a9a794', wear: 1.0 }); }
  // the wall round the zone: numbered panels
  for (let i = 0; i < 16; i++) { const a = -153 + i * 20.4, n = String(i + 1).padStart(2, '0'); if (Math.abs(a) > 9) S('N' + n, a, 2.3, -164.83, 's', 0.34, { wear: 0.8 }); S('S' + n, a, 2.3, 164.83, 'n', 0.34, { wear: 0.8 }); if (Math.abs(a + 42) > 4 && Math.abs(a - 116) > 7) S('W' + n, -164.83, 2.3, a, 'e', 0.34, { wear: 0.8 }); if (a < 156) S('E' + n, 164.83, 2.3, a, 'w', 0.34, { wear: 0.8 }); }
  stencils(w, L);
}

/** Where vehicles drove over open ground (wheel tracks; the grass keeps off them: grassAt in outskirts.js). */
export const LANES = [
  [[-90, 58], [-91, 49], [-95, 37], [-97, 21], [-96, 5], [-92, -9]], [[-88, 58], [-88, 45], [-84.5, 31], [-84.5, 15], [-88, 1], [-93, -9]], [[-120, 57], [-119, 46], [-113, 35], [-108, 19], [-110, 2]], [[-97, 22], [-104, 15], [-112, 19], [-110, 30], [-99, 31]],
  [[-108, -47], [-108, -60], [-106, -76], [-107, -88], [-112, -97], [-121, -104]], [[-106, -47], [-106, -68], [-109, -87], [-122, -95], [-130, -101]], [[-107, -90], [-104, -98], [-111, -106], [-114, -117]],
  [[-48, -22], [-60, -20.4], [-72, -20.8], [-88, -19.5]], [[-60, 63], [-62, 75], [-69, 88.5]], [[-99, 63], [-100, 80], [-97, 96], [-88, 104]], [[108, -57], [107, -46], [104, -34]], [[119, 63], [122, 84], [120, 110], [117, 134]], [[127, 58], [128, 42], [116, 33], [106, 30]],
  [[4, 97], [12, 92.5], [22, 90], [36, 91]], [[-7, -150], [-15, -144], [-21, -128], [-12, -112], [-6, -104]], [[46, -30], [58, -26], [74, -27], [98, -24]], [[42, 14], [56, 20], [70, 34], [86, 55]],
];

/** The lamps of the server racks (model srvrack, front to +x): one additive sheet per rack, one draw call. */
function rackLamps(w, at) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const g = c.getContext('2d'), U = 0.0445; g.fillStyle = '#000'; g.fillRect(0, 0, 256, 1024);
  const dot = (x, y, s, col) => { g.fillStyle = col; g.fillRect((x + 0.3) / 0.6 * 256 - s / 2, 1024 - (y / 2.05) * 1024 - s / 2, s, s); }; let y = 0.10;
  ['s2', 's2', 'g', 's1', 's1', 's1', 'g', 'u', 'g', 's2', 'p', 'w', 'p', 'w', 'g', 's1', 'g3', 'p', 'w', 'g', 's2', 's2', 'g', 's1', 's1', 'g', 'p', 'w', 'g3', 's1'].forEach((t, k) => {   // same order of units as RACK in tools/blender/decals.py
    const top = (y += U * ({ s2: 2, u: 4, g3: 3 }[t] || 1));
    if (t[0] === 's') for (let i = 0; i < 4; i++) dot(0.1573 + i * 0.0137, top - 0.0169, 3, w.hash(k, i) < 0.7 ? '#2cff70' : '#ff9a20'); else if (t === 'w') for (let i = 0; i < 24; i++) if (w.hash(i, k, 3) < 0.55) dot(-0.2221 + i * 0.01903, top - 0.0327, 2, '#28e860'); else if (t === 'u') { g.fillStyle = '#0c4a38'; g.fillRect(0.350 / 0.6 * 256, 1024 - (top - 0.0355) / 2.05 * 1024, 58, 27); }
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const P = [], V = [];
  for (const [x, y0, z] of at) for (const [a, b] of [[1, 0], [0, 0], [0, 1], [1, 0], [0, 1], [1, 1]]) { P.push(x, y0 + b * 2.05, z + 0.3 - a * 0.6); V.push(a, b); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2));
  const m = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ map: t, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); m.name = 'rack lamps'; m.userData.noLV = true; w.objects.add(m);
}

/** Printed strip on the drinks cooler of the shop (too small a print for the atlas). */
function coolerSign(w, x, y, z) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#1f5f8e'; g.fillRect(0, 0, 1024, 96); g.fillStyle = '#17496e'; g.fillRect(0, 84, 1024, 12); g.textBaseline = 'middle';
  g.fillStyle = '#eef3f2'; g.font = '700 62px "Hiragino Sans", "Noto Sans JP", sans-serif'; g.fillText('冷たい飲み物', 40, 46); g.font = '700 40px "Helvetica Neue", Arial, sans-serif'; g.fillText('COLD DRINKS', 520, 48);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(40,44,46,${0.05 + 0.2 * w.hash(i, 3)})`; g.fillRect(w.hash(i, 1) * 1024, w.hash(i, 2) * 96, 2 + 22 * w.hash(i, 4), 1 + 2 * w.hash(i, 5)); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.197), new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 })); m.position.set(x, y, z); m.rotation.y = PI / 2; m.receiveShadow = true; w.objects.add(m);
}

export function outskirtsStory(w, K) {
  const T = w.traces; if (!w.props.on) return;
  markings(w);
  const log = (globalThis.__gzStory = []);
  if (w.props.has('fridge')) coolerSign(w, 98.106, 1.775, 116.2);
  /** One prop. y omitted = on the visible floor. */
  const put = (n, x, z, yaw = 0, o = {}) => { if (!w.props.has(n)) return; const { y, ...q } = o, h = y ?? T.ground(x, z); if (n === 'suitcase_a' || n === 'suitcase_b') { q.dye = 1; q.tint = ['#6b4a32', '#4b4a45', '#6e2f2a', '#7b715e', '#3c4238'][Math.floor(w.hash(x, z, 9) * 5)]; }      // no two households had the same
    w.props.add(n, x, h, z, yaw + (w.hash(x, z) - 0.5) * 0.12, q); log.push([n, x, h, z]); };
  const F = (k, x, z, sx, sz, rot, o) => T.floor(k, x, z, sx, sz, rot, o), hh = (x, z) => w.hash(x, z, 9);

  // ---- 北検問所: the last queue
  for (const [z, r] of [[-124.6, 1.5], [-124.05, 1.65], [-122.5, 1.5], [-118.2, 1.62]]) put('suitcase_a', 3.76, z, r, { tint: null });
  put('duffel', 3.86, -123.3, 1.5); put('duffel', 3.85, -117.3, 1.62); put('suitcase_b', 4.05, -120.7, 1.25); put('randoseru', 3.86, -119.4, 0.4); put('wheelchair', 4.12, -116.2, 1.2); put('litter', 4.7, -123.4, 0.5); F('papers_a', 5.0, -120.6, 2.3, 2.3, 0.4); F('papers_b', 1.0, -128.4, 2.0, 2.0, 1.1); F('glass', 2.3, -127.3, 1.9, 1.9, 0);
  F('skid', -2.2, -124.4, 1.95, 9.5, 0, { a: 0.95 }); F('skid', 2.0, -87.4, 1.9, 11, PI, { a: 0.8 }); put('sawhorse', 2.5, -136.42, 0.03); put('sawhorse', -10.6, -143.92, -0.05); put('sawhorse', 9.5, -142.42, 0.06);
  put('suitcase_b', -3.55, -99.6, 0.5); put('duffel', -4.0, -103.4, 1.5); put('suitcase_a', -4.0, -106.6, -1.5); F('papers_b', -4.8, -100.4, 2.1, 2.1, 0.2);
  put('waterpack', 11.52, -149.82, 1.55); put('waterpack', 11.5, -149.8, 1.6, { y: 0.32 }); put('blankets', 12.2, -150.52, 0.05); put('blankets', 6.28, -150.5, 0.1); put('boxes_open', -6.55, -150.65, 0.4); F('cards', -5.4, -152.4, 2.3, 2.3, 0.7); F('papers_b', 4.6, -152.6, 1.9, 1.9, 2.2);
  put('foldchair', 6.6, -153.55, -PI / 2); hang('poster_c', 'z', 6.9, -156.35, 1.18, -1); hang('flyer', 'z', 6.9, -153.75, 1.42, -1); hang('flyer', 'z', 6.9, -153.45, 1.36, -1);
  T.wall('bullets', 'x', -152.9, 8.3, 9.4, 0.02, 0.98, 1, 1); T.wall('bullets', 'x', -152.9, 10.25, 11.05, 1.1, 2.0, 1, 1, { flip: true }); T.wall('bullets', 'z', 6.9, -154.4, -153.4, 0.3, 1.2, -1, 1); put('litter', 6.2, -146.8, 0.2);

  // ---- 管理棟 (92, -88): cleared in a hurry
  put('suitcase_a', 98.2, -80.36, PI); put('suitcase_a', 98.72, -80.36, PI + 0.1); put('duffel', 96.7, -80.95, 0.05, { y: 0.5 }); F('papers_a', 91.3, -82.9, 2.2, 2.2, 0.3); F('papers_b', 93.1, -81.5, 2.0, 2.0, 1.9); F('papers_b', 90.9, -86.4, 2.1, 2.1, 0.8);
  put('foldchair', 80.2, -81.05, PI); put('foldchair', 81.5, -82.95, 0.15); put('foldchair', 82.75, -81.55, 0.9, { y: 0.27, rx: PI / 2 }); put('files', 90.7, -84.6, 1.1);
  put('files', 81.6, -94.55, 0.2); put('files', 84.3, -94.6, 2.3); F('papers_a', 82.6, -93.2, 2.5, 2.5, 1.4); F('papers_b', 85.4, -90.6, 2.2, 2.2, 0.5); put('boxes_open', 79.75, -91.4, 1.5);
  if (w.props.has('trashcan')) put('trashcan', 104.5, -95.45, 0); F('soot', 104.2, -95.1, 1.6, 1.5, 0, { a: 0.8 }); T.wall('soot', 'z', 104.81, -95.75, -94.35, 0.2, 2.3, -1, 0.6); F('papers_b', 103.3, -94.3, 1.7, 1.7, 0.6); put('files', 101.3, -94.9, 0.7);
  const y2 = 3.708; put('files', 96.5, -94.4, 1.6, { y: y2 }); put('files', 96.6, -93.1, 0.3, { y: y2 }); F('papers_a', 98.0, -92.6, 2.3, 2.3, 0.9, { y: y2 }); put('foldchair', 103.6, -89.0, PI + 0.4, { y: y2 }); put('foldchair', 102.4, -81.0, 2.6, { y: y2 }); put('foldchair', 101.1, -80.75, 3.4, { y: y2 });
  F('soot', 91.7, -85.2, 3.6, 3.0, 0.4, { y: y2, a: 0.62, tint: [1.5, 1.2, 0.9] }); put('ceildebris', 91.6, -85.3, 0.8, { y: y2 }); put('files', 84.0, -89.9, 0.5, { y: y2 }); put('files', 82.5, -90.8, 2.1, { y: y2 }); put('files', 85.6, -85.6, 1.2, { y: y2 }); put('boxes_open', 80.6, -89.1, 0.12, { y: y2 }); put('boxes_open', 81.9, -89.0, -0.2, { y: y2 });
  F('papers_a', 83.4, -88.0 - 3.4, 2.2, 2.2, 0.3, { y: y2 }); F('papers_b', 86.4, -84.0, 2.3, 2.3, 1.9, { y: y2 }); F('cards', 93.0, -89.4, 2.0, 2.0, 0.8, { y: y2 }); put('papers', 90.9, -90.6, 0.6, { y: y2 }); put('papers', 85.0, -81.9, 2.6, { y: y2 }); put('litter', 93.7, -82.3, 1.1, { y: y2 }); put('packages', 80.4, -94.9, 0.1, { y: y2 });
  for (const [x, z, r, k] of [[84.6, -83.0, 0.3, 'a'], [86.8, -90.4, 1.4, 'b'], [81.8, -86.6, 2.1, 'b'], [92.2, -84.9, 0.7, 'b'], [99.4, -84.3, 1.9, 'b']]) F('papers_' + k, x, z, 2.1, 2.1, r, { y: y2 });
  put('boxes_open', 79.8, -95.1, 0.2, { y: y2 }); if (w.props.has('trashbag')) { put('trashbag', 94.4, -80.6, 0.4, { y: y2 }); put('trashbag', 93.8, -80.55, 2.4, { y: y2 }); }
  T.wall('bullets', 'x', -79.815, 93.95, 95.0, 1.35, 2.3, 1, 1); T.wall('bullets', 'x', -79.815, 89.2, 90.3, 0.9, 1.9, 1, 1, { flip: true }); hang('poster_c', 'x', -79.815, 90.75, 1.25, 1);

  // ---- 中央倉庫: relief goods on the way out
  put('boxes_open', -9.5, -4.8, PI / 2); put('waterpack', -9.7, 0.7, PI / 2); put('waterpack', -9.72, 0.72, PI / 2 + 0.05, { y: 0.35 }); put('blankets', -9.62, 1.42, PI / 2); put('blankets', -9.64, 7.2, PI / 2); put('waterpack', -9.7, 6.55, PI / 2); put('boxes_open', 5.5, 10.1, -PI / 2); put('waterpack', 5.7, 4.3, -PI / 2); put('blankets', 5.62, 3.6, -PI / 2);
  F('cards', -6.6, -2.6, 2.6, 2.6, 0.4); F('cards', 3.2, 8.4, 2.4, 2.4, 2.0); F('cards', -5.6, 13.2, 2.8, 2.8, 1.1); F('papers_b', 0.4, -8.0, 2.0, 2.0, 0.6); F('papers_b', -0.9, 19.7, 2.2, 2.2, 2.2); put('litter', -12.2, 10.2, 0.3); put('handtruck', 4.5, -2.58, 0.05); put('foldchair', 16.6, 18.1, -PI / 2 + PI); put('foldchair', 16.55, 19.0, PI / 2 + 2.9);
  // the hand-out in the middle aisle: parcels in rows inside a taped field, the queue marked on the floor; the last row was never taken
  { const t = (a, b, c, d) => w.B(a, 0.040, b, c, 0.0445, d, 'paint', { color: '#b7b4a6', collide: false }); t(-6.1, 9.3, -6.04, 16.7); t(-1.5, 9.3, -1.44, 16.7); t(-6.1, 9.3, -1.44, 9.36); for (let z = 18.6; z < 21.6; z += 0.95) t(-5.0, z, -2.6, z + 0.06);
    F('relief', -4.75, 17.8, 3.9, 1.75, 0);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const h = hh(i * 3.7 + 1, j * 2.3), x = -5.45 + j * 1.12, z = 9.95 + i * 1.12; if (i > 1 && h < 0.42 + (i - 2) * 0.09) { if (h < 0.10) F('cards', x, z, 1.3, 1.3, h * 60); continue; } put(h < 0.62 ? 'waterpack' : h < 0.82 ? 'blankets' : 'boxes_open', x, z, (h - 0.6) * 0.5 + (h > 0.82 ? PI / 2 : 0)); }
    put('boxes_open', -0.9, 14.6, 0.7); put('litter', -4.2, 15.6, 0.3); put('waterpack', -0.75, 12.1, 1.2); put('papers', -0.35, 16.7, 0.6); put('pallet', 2.6, 14.0, 0.06); put('pallet', 2.5, 15.3, -0.05); put('pallet', 2.7, -8.2, 1.5); put('pallet', -5.0, -7.2, 0.12); put('tyre', 3.4, 20.4, 0.3);
    F('skid', -1.4, -4.6, 1.9, 9.4, 0.05, { a: 0.75 }); F('skid', 2.2, 11.5, 1.9, 9.6, PI - 0.04, { a: 0.6 }); F('leaves', -3.9, -8.3, 3.2, 3.2, 0.4); F('leaves', 1.2, -9.1, 2.6, 2.6, 2.2); F('leaves', 1.6, 20.4, 3.4, 3.4, 1.3); F('leaves', -5.2, 21.2, 2.2, 2.2, 3.9); F('mud', 0.4, -7.6, 3.6, 3.6, 0.7, { a: 0.55 }); F('mud', -0.8, 20.6, 3.8, 3.8, 2.4, { a: 0.5 });
    for (const [x, z, s] of [[-10, 0, 3.0], [-9.4, 12.4, 2.8], [-23.6, 12, 3.2], [6.6, 0.4, 2.8], [6, 12.6, 3.0], [20.4, 0.6, 2.6]]) F('mud', x, z, s, s * 0.8, hh(x, z) * 6, { a: 0.42 }); }   // rain through the skylights
  F('papers_b', 24.1, 16.4, 1.6, 1.6, 0.8); put('litter', 24.6, 21.1, 1.2); put('blankets', 19.4, 21.55, PI); put('duffel', 20.5, 21.6, PI);
  for (const [n, x, z, r] of [['boxes_open', -17.2, 2.8, 1.9], ['boxes_open', -20.6, 5.3, 0.4], ['boxes_open', -25.8, 2.7, 1.2], ['litter', -15.6, 5.2, 0.9], ['litter', -21.8, -3.3, 2.0], ['boxes_open', 14.6, 8.4, 1.1], ['boxes_open', 18.2, 5.8, 0.6], ['litter', 11.8, 8.3, 1.4], ['boxes_open', 8.6, -0.4, 0.2]]) if (w.props.has(n)) put(n, x, z, r);
  for (const [x, z] of [[-26.2, -3.3], [-22.4, 2.7], [-18.8, -3.2], [-16.0, 5.4], [-12.6, 2.9], [8.2, 8.3], [12.6, 5.6], [17.4, 8.2], [20.6, 5.8]]) F(hh(x, z) < 0.6 ? 'cards' : 'papers_b', x, z, 2.3, 2.3, hh(z, x) * 6);   // torn off the lower tiers, thrown into the aisles
  // ---- B棟: luggage that was never sent on
  [['suitcase_a', -51.2], ['suitcase_a', -50.7], ['duffel', -49.9], ['suitcase_a', -49.15], ['suitcase_a', -48.68], ['randoseru', -48.1], ['duffel', -47.45]].forEach(([n, z], i) => put(n, n === 'duffel' ? 12.42 : 12.36, z, PI / 2 + (i % 2 ? 0.06 : -0.05)));
  for (const [x, z, r] of [[17.95, -51.0, 0.1], [18.5, -51.05, -0.1], [30.35, -51.55, 0.2]]) put('suitcase_a', x, z - 0.6, r); put('suitcase_b', 13.4, -49.4, 1.2); F('papers_b', 14.6, -48.2, 2.2, 2.2, 0.5);
  F('skid', 28.3, -46.9, 1.9, 9, -0.95, { a: 0.85 }); F('glass', 31.3, -43.3, 2.0, 2.0, 0.4); F('soot', 34.5, -43.5, 4.6, 3.4, 0, { a: 0.5 }); F('cards', 24.6, -46.9, 2.5, 2.5, 0.9); F('cards', 29.4, -49.6, 2.2, 2.2, 2.1); put('boxes_open', 26.95, -41.1, -PI / 2);

  // ---- 貨物駅 (-96, 116): the train was cancelled
  const p = 1.1, q = 1.142; put('suitcase_a', -103.55, 129.34, 0, { y: q }); put('suitcase_a', -103.02, 129.34, 0.1, { y: q }); put('randoseru', -105.75, 129.62, 0.2, { y: p + 0.5 }); put('duffel', -104.6, 129.62, 0.03, { y: p + 0.5 }); put('blankets', -106.52, 130.9, PI / 2, { y: q }); put('waterpack', -106.62, 131.75, PI / 2, { y: q });
  put('foldchair', -98.7, 132.95, 1.9, { y: q }); put('foldchair', -96.6, 131.2, PI / 2, { y: q }); F('papers_b', -99.6, 130.6, 2.0, 2.0, 0.6, { y: q }); put('litter', -102.6, 135.5, 0.7, { y: q }); put('suitcase_b', -106.0, 134.9, 1.7, { y: q }); F('papers_a', -90.4, 133.2, 2.2, 2.2, 1.2, { y: q }); put('files', -86.3, 131.4, 0.6, { y: q }); put('boxes_open', -88.6, 136.35, PI, { y: q });
  for (const [x, n] of [[-92.62, 'suitcase_a'], [-92.1, 'suitcase_a'], [-95.6, 'duffel'], [-108.5, 'suitcase_a'], [-80.55, 'duffel']]) put(n, x, 126.95, PI, { y: p }); put('suitcase_b', -99.2, 128.3, 0.1, { y: p }); put('chalkboard', -101.5, 128.52, PI, { y: p, s: [1, 1, 0.62] }); put('litter', -97.4, 126.6, 2.0, { y: p }); F('leaves', -86, 124.6, 2.6, 2.6, 0.5, { y: p, a: 0.95 }); F('leaves', -112.4, 125.4, 2.8, 2.8, 2.2, { y: p, a: 0.95 }); F('papers_b', -100.5, 127.2, 1.9, 1.9, 0.8, { y: p });
  for (const [n, x, y] of [['poster_e', -100.55, 1.2], ['poster_c', -99.85, 1.2], ['flyer', -99.3, 1.5], ['flyer', -98.98, 1.44], ['flyer', -99.28, 1.12]]) hang(n, 'x', 128.85, x, p + y, -1); hang('poster_e', 'x', 128.85, -88.3, p + 1.2, -1);
  for (const [x, y] of [[-73.7, 0], [-73.7, 0.31], [-72.98, 0]]) put('waterpack', x, 90.46, 0.02, { y: 0.042 + y }); put('blankets', -59.6, 90.55, 0.05); put('blankets', -60.2, 90.55, -0.05); F('cards', -66.2, 94.4, 2.6, 2.6, 0.4); F('cards', -58.8, 96.6, 2.3, 2.3, 1.6); F('papers_b', -81.6, 98.6, 1.9, 1.9, 0.2); F('leaves', -83.0, 95.4, 2.6, 2.6, 1.0, { a: 0.9 });

  // ---- 給油所 (104, 104): dry pumps
  for (const [x, z, r, n] of [[99.14, 103.1, 1.5, 'jerrycan'], [99.12, 102.72, 1.62, 'jerrycan_red'], [99.15, 102.33, 1.5, 'jerrycan'], [100.25, 102.45, 0.2, 'jerrycan_red'], [108.86, 105.0, -1.5, 'jerrycan'], [108.85, 105.42, -1.62, 'jerrycan'], [107.8, 105.55, 0.1, 'jerrycan_red']]) put(n, x, z, r, Math.abs(x - 100) < 0.6 || Math.abs(x - 108) < 0.6 ? { y: 0.2 } : {});
  for (const [x, z] of [[100, 114.75], [108.5, 114.7], [100.3, 113.2], [108.2, 113.15]]) F('glass', x, z, 2.2, 1.7, hh(x, z) * 6); F('cards', 103.2, 116.0, 2.4, 2.4, 0.5); put('boxes_open', 101.5, 120.9, 0.9); put('boxes_open', 110.45, 120.6, PI / 2); put('litter', 107.0, 116.4, 0.4); F('papers_b', 101.6, 122.2, 1.6, 1.4, 1.2); put('packages', 102.5, 118.0, PI + 0.1, { y: 1.0 }); F('prints', 104.4, 115.6, 0.6, 2.4, 0.1, { a: 0.8 });
  if (w.props.has('trashbag')) for (const [x, z] of [[111.5, 115.0], [111.55, 115.65], [114.5, 120.2]]) put('trashbag', x, z, hh(x, z) * 6); put('litter', 112.2, 116.4, 0.6); hang('poster_c', 'x', 113.875, 102.95, 1.2, -1); hang('flyer', 'x', 113.875, 105.95, 1.4, -1);

  // ---- 駐屯地 (-112, -112): the order to pull out
  put('fieldradio', -112.75, -123.1, PI + 0.2, { y: 0.8 }); F('papers_b', -111.6, -123.0, 1.15, 1.1, 0.4, { y: 0.8 }); put('foldchair', -112.9, -121.95, PI); put('foldchair', -111.5, -121.9, PI + 0.3); put('foldchair', -110.35, -124.0, 0.4, { y: 0.27, rx: PI / 2 });
  for (const [x, i] of [[-126.4, 0], [-126.02, 1], [-125.64, 2], [-125.2, 3]]) put('jerrycan', x, -96.72, (i % 2 ? 0.1 : -0.08)); F('soot', -128.4, -116.2, 3.0, 2.8, 0.3, { a: 0.95 }); if (w.props.has('sticks')) put('sticks', -128.4, -116.2, 0.4, { s: 0.46 }); put('files', -128.0, -115.5, 0.8); F('papers_b', -127.2, -117.0, 2.0, 2.0, 0.5);
  for (const [x, z] of [[-120.1, -119.24], [-119.3, -119.22], [-101.9, -119.24], [-120.3, -101.24]]) put('duffel', x, z, 0.02); put('fieldradio', -103.6, -108.1, 0.1, { y: 0.9 }); put('files', -105.2, -101.2, 0.5); F('papers_a', -104.2, -102.6, 2.3, 2.3, 1.0); put('foldchair', -106.6, -100.95, 0.2); put('boxes_open', -98.75, -105.0, -PI / 2); put('litter', -117.4, -85.6, 0.2); F('cards', -108.0, -118.2, 2.2, 2.2, 0.9);

  // ---- C棟: unit 1 was lived in, unit 3 is a workshop · garages · 無線中継所 · ポンプ室
  put('blankets', -76.5, -31.3, -PI / 2); put('blankets', -76.48, -30.55, -PI / 2); put('waterpack', -76.42, -29.7, -PI / 2); put('foldchair', -76.7, -28.75, -PI / 2); put('duffel', -76.5, -27.75, -PI / 2 + 0.05); put('litter', -78.1, -29.5, 0.8); F('papers_b', -79.4, -27.4, 1.9, 1.9, 1.2); F('cards', -78.0, -30.9, 2.0, 2.0, 0.3);
  put('jerrycan_red', -60.42, -28.4, -PI / 2); put('jerrycan', -60.4, -28.0, -PI / 2 + 0.1); F('glass', -64, -27.4, 1.6, 1.6, 0);
  put('suitcase_a', 103.5, 23.72, 0); put('suitcase_a', 104.02, 23.72, 0.08); put('duffel', 104.9, 23.76, 0.02); put('randoseru', 105.7, 23.7, 0.5); put('blankets', 101.98, 25.2, PI / 2); put('waterpack', 101.92, 24.4, PI / 2); put('jerrycan', 100.9, 24.8, -PI / 2); put('jerrycan_red', 100.92, 24.4, -PI / 2);
  put('blankets', 115.2, 23.6, PI / 2); put('foldchair', 115.4, 22.6, PI / 2 + 0.2); put('litter', 116.4, 23.4, 0.4); F('papers_b', 111.2, 25.4, 1.8, 1.8, 0.6);
  put('fieldradio', 116.75, 144.35, PI + 0.1, { y: 0.75 }); put('foldchair', 117.7, 143.45, 0.3); put('blankets', 116.5, 141.3, PI / 2); put('waterpack', 116.42, 140.4, PI / 2); put('litter', 118.4, 141.0, 0.2); F('papers_b', 118.7, 143.1, 2.0, 2.0, 0.5); F('soot', 22, 95.6, 3.2, 6.5, 0, { a: 0.35 });
  T.wall('bullets', 'z', -164.82, -47.2, -46.0, 1.0, 2.1, 1, 1); T.wall('bullets_m', 'x', -34.16, -58.9, -57.8, 1.2, 2.2, -1, 1);

  // ---- the floors: every room keeps something of its last evening (low things only, they step aside for furniture and loot)
  const F2 = 3.708, ST = 1.142, aabb = new Map(), RING = [[0, 0]]; for (const q of [0.4, 0.8, 1.2, 1.7]) for (let i = 0; i < 8; i++) RING.push([q * Math.cos(i * PI / 4), q * Math.sin(i * PI / 4)]);
  const boxOf = (it) => { let b = aabb.get(it); if (!b) aabb.set(it, b = it.q.lods[0].boundingBox.clone().applyMatrix4(it.m)); return b; }, FLAT = /^(fir|bush|snag|track|towerroof|tent|poster|flyer|board|wboard|mapboard|crane|duct|pipes|cabletray|ceil)/;
  function low(n, x, z, yaw = 0, o = {}) {
    const B = w.props.has(n) && propBox(n); if (!B) return false;
    const y = o.y ?? T.ground(x, z), c = Math.cos(yaw), t = Math.sin(yaw), hx = (B.max.x - B.min.x) / 2, hz = (B.max.z - B.min.z) / 2, ex = hx * Math.abs(c) + hz * Math.abs(t) - 0.03, ez = hx * Math.abs(t) + hz * Math.abs(c) - 0.03, bx = (B.min.x + B.max.x) / 2, bz = (B.min.z + B.max.z) / 2, ox = bx * c + bz * t, oz = -bx * t + bz * c;
    for (const [dx, dz] of RING) {
      const X = x + dx + ox, Z = z + dz + oz, hit = (b) => b.x1 > X - ex && b.x0 < X + ex && b.z1 > Z - ez && b.z0 < Z + ez && b.y1 > y + 0.10 && b.y0 < y + 0.55;
      if (w.phys.near(X, Z, Math.max(ex, ez) + 0.1).some(hit) || w.loot.some((l) => Math.abs((l.y || 0) - y) < 0.6 && Math.abs(l.x - X) < ex + 0.55 && Math.abs(l.z - Z) < ez + 0.55)) continue;
      if (w.props.items.some((it) => { if (FLAT.test(it.model || '') || Math.abs(it.m.elements[12] - X) > 7 || Math.abs(it.m.elements[14] - Z) > 7) return false; const b = boxOf(it); return b.max.x > X - ex && b.min.x < X + ex && b.max.z > Z - ez && b.min.z < Z + ez && b.max.y > y + 0.03 && b.min.y < y + 0.5; })) continue;
      put(n, x + dx, z + dz, yaw, { ...o, y }); return true;
    }
    return false;
  }
  /** Shallow piece standing at / hanging on a wall face (as in Traces.wall), h = height above the floor y. */
  const atWall = (n, axis, face, a, out, y = 0.042, h = 0) => { if (!w.props.has(n)) return; const X = axis === 'x', f = face + out * 0.022; w.props.add(n, X ? a : f, y + h, X ? f : a, X ? (out > 0 ? 0 : PI) : (out > 0 ? PI / 2 : -PI / 2)); };
  /** A panel of the suspended ceiling that came loose, and what fell down with it. */
  const fallen = (x, z, yaw, y = 0) => { const q = (w.rooms || []).find((m) => m.ceilY && !m.shell && x > m.x0 && x < m.x1 && z > m.z0 && z < m.z1 && Math.abs(m.y0 - y) < 0.6);
    if (q) { const [lx, lz] = lampSpots(q).sort((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z))[0], d = Math.hypot(x - lx, z - lz); if (d < 1.5) { const a = d > 0.2 ? Math.atan2(z - lz, x - lx) : yaw; x = Math.min(q.x1 - 0.8, Math.max(q.x0 + 0.8, lx + Math.cos(a) * 1.5)); z = Math.min(q.z1 - 0.8, Math.max(q.z0 + 0.8, lz + Math.sin(a) * 1.5)); } }   // not in front of a lamp
    if (q && w.props.has('ceilhang')) w.props.add(w.hash(x, z, 3) < 0.5 && w.props.has('ceilhang_b') ? 'ceilhang_b' : 'ceilhang', x, q.ceilY, z, yaw); low(['ceildebris', 'ceildebris_b', 'ceildebris_c'].filter((n) => w.props.has(n))[Math.floor(w.hash(z, x, 5) * 2.99)] || 'ceildebris', x + 0.3 * Math.sin(yaw), z + 0.3 * Math.cos(yaw), yaw + 1, y > 1 ? { y } : {}); };
  if (w.props.has('futon')) {
    // 中央倉庫: people slept in the break room; the store office was half cleared
    low('futon', 18.35, 20.75, PI); low('futon', 19.75, 20.7, PI + 0.06); low('futon', 21.3, 20.8, PI - 0.05); low('papers', 18.0, 16.0, 0.5); low('archive', 20.9, 15.6, 0.1); put('tableset', 25.0, 18.5, 0.05, { y: 0.755 });
    low('archive', -31.4, 16.6, 1.5); low('papers', -26.2, 21.2, 0.2); low('matroll', -30.2, 18.6, 0.35); fallen(-29.4, 17.4, 0.8); low('archive', 19.0, -7.9, 0.1, { y: 3.608 }); low('cables', 22.6, -5.6, 0.4, { y: 3.608 }); low('papers', 25.2, -4.4, 1.4, { y: 3.608 });
    low('planks', -19.4, -1.9, 0.02); low('pipestack', -22.6, 3.9, -0.02); low('matroll', 14.4, 1.0, 0.1); low('planks', 11.2, 7.0, 0.04); low('toolspread', 6.4, -7.6, 0.3);
    // 管理棟: 1F records and office, 2F
    low('archive', 82.6, -88.2, 0.2); low('archive', 84.6, -86.6, 1.7); low('archive', 80.7, -91.6, 1.5); low('papers', 85.6, -93.4, 0.8); low('archive', 98.6, -87.0, 0.4); low('cables', 101.4, -88.8, 0.3); low('papers', 103.6, -86.0, 1.2); low('matroll', 99.4, -94.8, 0.08); fallen(102.6, -92.4, 2.2); low('papers', 93.6, -92.8, 0.4); low('ceildebris', 94.6, -88.6, 0.7);
    for (const [n, x, z, a] of [['archive', 81.2, -89.6, 0.3], ['archive', 92.6, -94.4, 1.5], ['cables', 84.6, -84.6, 0.2], ['cables', 90.6, -92.2, 1.6], ['matroll', 82.8, -94.9, 0.03], ['papers', 88.6, -81.4, 0.9], ['archive', 80.6, -82.4, 1.4], ['cables', 93.0, -84.0, 1.2], ['futon', 98.2, -86.4, 0.1], ['papers', 96.6, -81.4, 0.3], ['cables', 101.6, -85.8, 0.5], ['archive', 103.6, -83.2, 1.6], ['archive', 97.0, -90.0, 0.5], ['papers', 103.4, -94.6, 1.0]]) low(n, x, z, a, { y: F2 });
    fallen(83.4, -91.2, 0.5, F2); fallen(91.8, -82.8, 2.6, F2); fallen(99.0, -83.4, 1.2, F2); put('foldchair', 98.0, -83.0, 0.7, { y: F2 + 0.27, rx: PI / 2 }); put('foldchair', 100.0, -82.0, 2.3, { y: F2 + 0.27, rx: PI / 2 }); put('foldchair', 86.0, -87.6, 1.2, { y: F2 + 0.27, rx: PI / 2 });
    // B棟 · C棟 · garages: work that was never finished
    low('planks', 20.6, -44.6, 0.1); low('pipestack', 21.0, -50.2, 0.02); low('matroll', 33.6, -50.6, 0.05); low('toolspread', 24.4, -43.2, 1.3); low('papers', 36.8, -48.4, 0.4); low('futon', 37.6, -41.6, PI / 2);
    low('futon', -80.0, -30.6, PI / 2 + 0.05); low('papers', -78.0, -24.9, 0.1); low('planks', -72.0, -30.4, PI / 2 + 0.06); low('toolspread', -61.9, -28.2, 1.2); low('planks', -66.9, -29.4, PI / 2); low('archive', -69.4, -32.6, 0.2);
    low('toolspread', 98.6, 21.8, 0.3); low('pipestack', 99.8, 24.8, PI / 2); low('toolspread', 106.6, 20.2, 1.4); low('planks', 113.6, 22.8, PI / 2); low('futon', 117.0, 20.6, 0.05); low('toolspread', 119.6, 24.0, 0.9); low('planks', 123.0, 23.6, PI / 2); low('papers', 126.6, 25.6, 0.3); low('toolspread', 103.0, 46.2, 0.4); low('pipestack', 109.6, 44.6, PI / 2);
    // 給油所 · 貨物駅 · 信号所 · 貨物上屋
    fallen(106.6, 118.4, 0.9); low('papers', 98.2, 116.0, 0.7); low('ceildebris', 109.0, 119.6, 0.2); low('archive', 98.0, 121.8, 0.2); low('planks', 94.4, 117.6, PI / 2);
    for (const [n, x, z, a] of [['futon', -105.4, 135.7, PI / 2], ['futon', -102.8, 135.8, PI / 2 + 0.05], ['papers', -100.6, 130.0, 0.3], ['futon', -99.4, 135.6, PI / 2 - 0.05], ['archive', -91.6, 135.8, 0.1], ['papers', -86.8, 134.6, 1.3], ['planks', -89.4, 131.2, 0.05], ['matroll', -91.4, 130.4, 0.1]]) low(n, x, z, a, { y: ST });
    put('tableset', -105.2, 136.4, 0.04, { y: ST + 0.455 }); low('papers', -147.4, 127.9, 0.5, { y: 3.142 }); low('futon', -149.2, 127.3, PI, { y: 3.142 }); low('cables', -148.4, 126.4, 0.1);
    low('planks', -63.6, 100.8, 0.04); low('pipestack', -71.4, 100.7, -0.03); low('matroll', -80.6, 92.4, 0.2); low('planks', -57.4, 92.6, 1.5); low('papers', -76.0, 97.6, 0.6); low('tyre', -67.0, 91.6, 0.2);
    // 駐屯地 · posts · technical rooms
    atWall('gunrack', 'z', -97.3, -119.6, 1, 0.042, 0.62); atWall('gunrack', 'z', -92.7, -117.4, -1, 0.042, 0.62); atWall('gunrack', 'x', -108.85, -103.2, 1, 0.042, 0.62); atWall('stretcher', 'x', -108.85, -100.2, 1); atWall('stretcher', 'x', -108.85, -99.5, 1); low('cables', -103.6, -106.4, 0.3); low('archive', -99.6, -106.8, 1.5); low('papers', -107.6, -100.4, 0.2);
    low('futon', -123.6, -105.0, 0.02); low('futon', -105.6, -123.0, 0.03); low('archive', -120.0, -123.6, 0.2);
    { const Z = [132.05, 132.72, 133.39, 136.62, 137.29]; for (const z of Z) atWall('srvrack', 'z', 133.2, z, 1, 0.048); rackLamps(w, Z.map((z) => [133.2 + 0.292, 0.048, z])); } low('cables', 135.2, 133.6, 0.3); fallen(138.4, 136.4, 0.4); low('archive', 135.2, 136.6, 0.4);
    low('cables', 119.6, 141.6, 1.3); low('cables', 118.6, 139.4, 0.1); low('archive', 121.8, 139.2, 0.3); low('cables', 115.6, -16.2, 0.5); low('archive', 117.6, -15.8, 1.4); fallen(115.0, -15.4, 1.6);
    low('archive', 85.0, -103.6, 0.1); low('archive', 88.0, -100.4, 1.6); low('papers', 86.2, -101.6, 0.7); low('toolspread', 33.2, 97.6, 0.6); low('papers', 9.6, -154.4, 0.3);
    // yards
    for (const [n, x, z, a] of [['planks', -118.6, 22.4, 0.4], ['pipestack', -101.2, -5.8, 1.2], ['planks', -96.6, 38.6, 1.9], ['pipestack', 32.6, 13.4, PI / 2], ['planks', 38.6, 0.8, 1.5], ['planks', -121.4, -114.6, 0.6], ['pipestack', -99.6, -132.4, 0.1], ['planks', 26.8, 96.6, 0.2], ['pipestack', 7.4, 100.6, 0.1], ['pipestack', 118.4, -21.6, PI / 2], ['planks', 101.6, -25.6, PI / 2], ['planks', 125.4, 132.8, 0.3]]) low(n, x, z, a);
  }

  // ---- the one big thing each room is remembered by (tools/blender/props_rooms.py): flat against a wall, moved along it until nothing is in the way
  const big = (n, axis, face, a, out, y = 0.042, h = 0, sc = 1, force = false) => {
    const Q = w.props.has(n) && propBox(n); if (!Q) return; const X = axis === 'x', hw = (Q.max.x - Q.min.x) / 2 * sc, d = (Q.max.z - Q.min.z) * sc + 0.04, y0 = y + h + Q.min.y * sc + 0.05, y1 = y + h + Q.max.y * sc - 0.03;
    for (const t of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.3, -1.3]) { const c = a + t, u0 = c - hw, u1 = c + hw, v0 = Math.min(face + out * 0.05, face + out * d), v1 = Math.max(face + out * 0.05, face + out * d), hit = (x0, x1, z0, z1, p0, p1) => (X ? x0 < u1 && x1 > u0 && z0 < v1 && z1 > v0 : z0 < u1 && z1 > u0 && x0 < v1 && x1 > v0) && p0 < y1 && p1 > y0;
      const mx = X ? c : face + out * d / 2, mz = X ? face + out * d / 2 : c;
      if (!force && w.phys.near(mx, mz, hw + 0.4).some((b) => hit(b.x0, b.x1, b.z0, b.z1, b.y0, b.y1)) || w.loot.some((l) => Math.abs((l.y || 0) - y) < 1.4 && hit(l.x - 0.55, l.x + 0.55, l.z - 0.55, l.z + 0.55, y, y + 1.4)) || (w.doorways || []).some((q) => Math.abs(q.y0 - y) < 0.7 && (q.axis === 'x' ? hit(q.a - 0.1, q.b + 0.1, q.fixed - 0.8, q.fixed + 0.8, q.y0, q.y1) : hit(q.fixed - 0.8, q.fixed + 0.8, q.a - 0.1, q.b + 0.1, q.y0, q.y1)))) continue;
      if ((w.windows || []).some((q) => q.axis === axis && Math.abs(q.fixed - face) < 0.4 && q.a < u1 && q.b > u0 && q.y0 < y1 && q.y1 > y0)) continue;
      if (!force && w.props.items.some((it) => { if (FLAT.test(it.model || '') && !/^(poster|board|wboard|mapboard)/.test(it.model) || Math.abs(it.m.elements[12] - mx) > 4 || Math.abs(it.m.elements[14] - mz) > 4) return false; const b = boxOf(it); return hit(b.min.x, b.max.x, b.min.z, b.max.z, b.min.y, b.max.y); })) continue;
      const f = face + out * 0.022; w.props.add(n, X ? c : f, y + h, X ? f : c, X ? (out > 0 ? 0 : PI) : (out > 0 ? PI / 2 : -PI / 2), { s: sc }); log.push([n, X ? c : f, y + h, X ? f : c]); return; }
    log.push(['!' + n, X ? a : face, y, X ? face : a]); };
  if (w.props.has('railpanel')) {
    big('powerpanel', 'x', 131.1, 134.6, 1, 0.048); big('floorac', 'z', 141.9, 132.4, -1, 0.048); big('battrack', 'x', -13.6, 114.2, -1, 0.048, 0, 0.72);                                                       // サーバー室
    big('railpanel', 'z', -146.1, 126.5, -1, 3.142, 1.90, 0.64); big('wallphone', 'z', -150.9, 125.2, 1, 3.142, 1.15); put('logbooks', -149.5, 124.7, 0.1, { y: 3.9 }); big('timetable', 'x', 129.15, -97.9, 1, ST, 0.95);   // 信号所, 待合室
    big('cigrack', 'x', 122.85, 104, -1, 0.042, 1.0); put('register', 103.8, 118.0, PI + 0.08, { y: 1.0 });                                                                                    // 売店
    big('frame', 'x', -95.82, 99.2, 1, F2, 2.0); big('frame', 'x', -95.82, 100.1, 1, F2, 2.0, 0.8); low('lowtable', 102.2, -90.2, 0.1, { y: F2, s: 0.8 });                                      // 所長室
    big('pumpset', 'x', 100.88, 34.0, -1, 0.042, 0, 1, true); big('powerpanel', 'z', 36.88, 97.4, -1, 0.042); big('powerpanel', 'z', 118.4, -16.4, -1, 0.042);                                              // ポンプ室, 変電所の小屋
    put('cookset', -127.2, -114.6, 0.6); put('ammoempty', -113.6, -121.2, 0.4); put('ammoempty', -11.4, -149.6, 1.2); put('noticeboard', -8.4, -144.45, 0.04); put('noticeboard', 7.9, -142.9, -0.05);           // 駐屯地, 検問所
    for (const [x, z, r] of [[-3.2, -167.4, 0.05], [2.9, -167.6, -0.06], [-1.2, -169.4, 0.1], [9.5, -144.2, 0.02], [-10.4, -145.7, -0.04]]) put('razorwire', x, z, r);
    for (const [x, z, r] of [[-100.4, 135.1, 0.2], [-95.4, 134.8, PI / 2], [-104.2, 131.6, 1.4]]) low('bedroll', x, z, r, { y: ST }); low('bedroll', 15.0, -41.0, 0.1); low('bedroll', -79.6, -26.0, 1.5);
    w.props.add('hvsign', 110.0, 1.2, -11.93, 0); w.props.add('hvsign', 99.93, 1.2, -17.5, -PI / 2); w.props.add('hvsign', 109.0, 1.2, -32.07, PI);
  }

  // ---- bicycles, dropped where their riders got off
  for (const [x, z, r, s, c] of [[-99.9, 141.4, 0.32, 1, '#3f5a78'], [-94.2, 140.9, 2.4, -1, '#4c6a52'], [50.4, 65.9, 1.35, 1, '#8b8d88'], [4.9, -112.3, 0.5, 1, '#3f5a78'], [98.4, 112.1, 1.2, -1, '#a08a3a'], [81.2, -78.6, 1.45, 1, '#7f3a30'], [-4.9, -146.0, -0.4, -1, '#5b5e60']]) put('bicycle', x, z, r, { tint: c, rz: 1.33 * s, y: T.ground(x, z) + 0.10 });

  for (const [x, z, r, c, l] of [[-102.6, 138.93, PI / 2, '#7f3a30', 1], [-100.7, 138.95, PI / 2 + 0.05, '#8b8d88', 1], [96.3, -79.38, PI / 2 + 0.03, '#4c6a52', 1]]) put('bicycle', x, z, r, { tint: c, rz: -0.13 * l, y: T.ground(x, z) });   // …or left against a wall

  // ---- roads: the edge breaks away
  { const R = (w.slabs || []).filter((r) => r[5] === 'asphalt' && r[4] < 0.12), road = (x, z) => (w.slabs || []).some((r) => r[4] > 0.024 && r[4] < 0.4 && x > r[0] && x < r[2] && z > r[1] && z < r[3]) || w.rooms.some((r) => x > r.x0 - 0.5 && x < r.x1 + 0.5 && z > r.z0 - 0.5 && z < r.z1 + 0.5);
    for (const [x0, z0, x1, z1, top] of R) for (const X of [true, false]) { const a0 = X ? x0 : z0, a1 = X ? x1 : z1;
      for (const s of [-1, 1]) { const e = X ? (s > 0 ? z1 : z0) : (s > 0 ? x1 : x0); for (let a = a0 + 2; a < a1 - 1.9; a += 4) { const x = X ? a : e, z = X ? e : a; if (road(X ? a : e + s * 0.6, X ? e + s * 0.6 : a)) continue; F('edge', x + (X ? 0 : s * 0.10), z + (X ? s * 0.10 : 0), 4.02, 1.05 + 0.5 * hh(x, z), X ? (s > 0 ? 0 : PI) : s * PI / 2, { y: top - 0.002, flip: hh(z, x) < 0.5 }); } } } }
  // ---- roads: covers, holes, leaves along the edges
  for (const [x, z] of [[-100, 61.5], [-50, 58.6], [30, 61.4], [80, 58.5], [121, 61.6], [1.6, -80], [-1.7, -118], [1.5, 92], [-1.5, 131], [-60, -45.2], [-120, -43], [70, -61.4], [-1.4, 44]]) F('manhole', x, z, 0.78, 0.78, hh(x, z) * 6, { tint: [0.46, 0.45, 0.43] });
  for (const [x, z, s] of [[4.1, -70, 1.6], [-4.0, -92, 1.9], [4.2, 78, 1.7], [-38, 62.9, 1.8], [57, 57.0, 2.0], [-84, -46.9, 1.7], [103, -57.3, 1.8], [-4.1, 112, 1.6], [140, 62.8, 2.0], [22, -62.7, 1.7]]) F('hole_' + 'abcd'[Math.floor(hh(x, z) * 4)], x, z, s, s, hh(z, x) * 6);
  const flat = (x, z, r) => Math.max(...[[r, 0], [-r, 0], [0, r], [0, -r]].map(([a, b]) => Math.abs(terrainH(x + a, z + b) - terrainH(x, z)))) < 0.05;
  for (let i = 0; i < 90; i++) {                                         // drifts of leaves: road edges, foot of the outer wall, building corners
    const a = hh(i, 3.1), b = hh(i, 7.7), k = i % 5, L = -155 + 310 * a, s = 1.8 + 1.8 * b; let x, z;
    if (k === 0) { x = (b < 0.5 ? -1 : 1) * (5.3 + b); z = L; if (z > -26 && z < 36) continue; } else if (k === 1) { x = L; z = b < 0.5 ? 55.6 - b : 64.4 + b; } else if (k === 2) { x = b < 0.5 ? -163.6 : 163.6; z = L; } else if (k === 3) { x = L; z = b < 0.5 ? -163.6 : 163.6; } else { x = -160 + 155 * a; z = b < 0.5 ? -48.8 : -39.3; }
    if (flat(x, z, s / 2)) F('leaves', x, z, s, s, a * 6.28, { a: 0.95, flip: b < 0.3 });
  }
  // ---- open ground: wheel tracks between the gates and the loading places, trodden mud, gravel, what falls off lorries
  LANES.forEach((L, i) => { T.strip('tracks', L, i === 3 ? 1.5 : 2.3, { a: 0.92 + 0.08 * hh(i, 2), rep: 4, tint: [0.62, 0.57, 0.50] }); if (i % 3 === 0) T.strip('tracks', L.map(([x, z]) => [x + 0.7, z + 0.5]), 2.3, { a: 0.75, rep: 4, tint: [0.72, 0.66, 0.58] }); });
  const free = (x, z, r) => !w.phys.near(x, z, r).some((b) => b.y1 > 0.12 && b.y0 < 0.5 && b.x1 > x - r && b.x0 < x + r && b.z1 > z - r && b.z0 < z + r) && !(w.slabs || []).some((q) => x > q[0] - 0.6 && x < q[2] + 0.6 && z > q[1] - 0.6 && z < q[3] + 0.6) && !(w.rooms || []).some((q) => x > q.x0 - 0.6 && x < q.x1 + 0.6 && z > q.z0 - 0.6 && z < q.z1 + 0.6);
  LANES.forEach((L, i) => L.slice(1, -1).forEach(([x, z], k) => { const a = hh(x, z), X = x + (a - 0.5) * 3, Z = z + (hh(z, x) - 0.5) * 3; if (flat(X, Z, 1.2)) F(a < 0.6 ? 'mud' : 'gravel', X, Z, 2.4 + 1.6 * a, 2.4 + 1.6 * a, a * 40, { a: a < 0.6 ? 0.8 : 0.9 }); }));
  // slabs that run under the rising ground: earth washed over the line where they disappear
  for (const [x0, z0, x1, z1, top] of (w.slabs || []).filter((r) => r[4] < 0.2)) for (let x = x0; x < x1 - 0.5; x += 2.2) for (let z = z0; z < z1 - 0.5; z += 2.2) {
    const c = [[0, 0], [2.2, 0], [0, 2.2], [2.2, 2.2]].map(([a, b]) => drawnH(w, Math.min(x + a, x1), Math.min(z + b, z1)) > top - 0.012); if (c.every(Boolean) || !c.some(Boolean)) continue;
    const a = hh(x, z), b = hh(z, x), s = 3.6 + 1.2 * a; T.drape(a < 0.35 ? 'mud' : 'gravel', x + 1.1 + (b - 0.5), z + 1.1 + (a - 0.5), s, s, a * 40, { a: 0.94, tint: a < 0.35 ? [1.5, 1.32, 1.05] : [1.05, 0.98, 0.84] });
  }
  const YARDS = [[-136, -10, -81, 52, 46], [-132, -132, -92, -92, 20], [-86, -23, -48, -15, 9], [44, -34, 100, -14, 14], [-82, 86, -50, 104, 8], [2, 86, 40, 104, 10], [92, 28, 130, 54, 14], [44, 8, 92, 50, 14], [-26, -150, -8, -96, 10], [-110, 140, -78, 158, 10], [112, 126, 146, 152, 10]];
  const LOW = [['pallet', 0.20], ['litter', 0.40], ['boxes_open', 0.47], ['chunk_a', 0.55], ['chunk_b', 0.62], ['tyre', 0.68], ['cone_b', 0.72], ['cards', 0.82], ['papers_b', 0.88], ['gravel', 1]];
  for (const [i, [x0, z0, x1, z1, n]] of YARDS.entries()) for (let k = 0; k < n; k++) {
    const x = x0 + (x1 - x0) * w.hash(k * 1.31 + i, i, 21), z = z0 + (z1 - z0) * w.hash(i, k * 1.77 + i, 22), c = w.hash(k, i, 23), t = LOW.find((q) => c < q[1])[0], r = /rubbish|pallet/.test(t) ? 1.1 : 0.7; if (!free(x, z, r) || !flat(x, z, r)) continue;
    const y = terrainH(x, z), a = w.hash(k, i, 24) * 6.28;
    if (/cards|papers|gravel/.test(t)) F(t, x, z, t === 'gravel' ? 2.8 : 2.0, t === 'gravel' ? 2.8 : 2.0, a, { a: 0.9 }); else { put(t, x, z, a, { y: y - (t === 'pallet' ? 0.03 : 0.02), rz: t === 'pallet' ? (c - 0.1) * 0.12 : 0 }); if (t !== 'litter') F(c * 97 % 1 < 0.5 ? 'gravel' : 'mud', x + 0.3, z - 0.2, 2.2, 2.2, a, { a: 0.55 }); }
  }
  let n = 0; for (const it of [...w.props.items]) if (/^fir/.test(it.model || '') && it.part === 'body') { const x = it.m.elements[12], z = it.m.elements[14]; if (n < 260 && flat(x, z, 1.4)) { F('needles', x, z, 3.4, 3.4, hh(x, z) * 6, { a: 0.9 }); n++; } }

  /** Paper on an outside wall: axis / face as in Traces.wall. */
  function hang(name, axis, face, a, y, out) { if (!w.props.has(name)) return; const X = axis === 'x', f = face + out * 0.004; w.props.add(name, X ? a : f, y, X ? f : a, X ? (out > 0 ? 0 : PI) : (out > 0 ? PI / 2 : -PI / 2)); }
}
