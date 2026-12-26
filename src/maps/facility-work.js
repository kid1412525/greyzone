// ============================================================
// GREYZONE — 北方研究施設: the last days outside (検問・受付・配給・集積), under the snow that came after.
//   facilityWork(w)    while the map is built: what stands in the way, boards, bags
//   facilityMarks(w)   w.settle: trodden snow, wheel slush, meltwater and rust on the walls
// Six places: 正門 · 本館正面 · 検疫テント · 第一倉庫 · 宿舎 · (車両整備棟: src/maps/blanket-yards.js). Off in 画質「低」 and on phones.
// ============================================================
import { Marks } from './marks.js';
import { stencils } from './lettering.js';

const H = Math.PI / 2, YEL = ['#c9b54a', '#1c1b18', '#1c1b18'], RED = ['#d9d6c8', '#a3261c', '#a3261c'], BLU = ['#d9d6c8', '#1f3b57', '#1f3b57'], GRN = ['#d9d6c8', '#2a6a48', '#2a6a48'];
const SLUSH = [0.075, 0.074, 0.070], SNOW = [0.47, 0.50, 0.55], RUST = [0.105, 0.050, 0.026];

export function facilityWork(w) {
  if (!w.props.on) return; const has = (n) => w.props.has(n), G = (x, z) => w.traces.ground?.(x, z) || 0, P = (n, x, z, a = 0, o, y) => has(n) && w.props.add(n, x, y ?? G(x, z), z, a, { snow: 0.7, far: 55, ...o }), S = (n, x, z, a = 0, o = {}) => has(n) && w.solid(n, x, G(x, z), z, a, { snow: 0.8, ...o }, true), L = [], T = (t, x, y, z, f, h, b) => L.push({ t, at: [x, y, z], f, h, rib: 0, wear: 0.6, board: b });
  /** A board on two posts let into the snow, facing ±z: rows of [text, height, colours]. */
  const board = (x, z, wd, rows, s = 1) => { const y = G(x, z), h = rows.reduce((a, r) => a + r[1] * 1.75, 0.1); for (const d of [-1, 1]) w.B(x + d * (wd / 2 - 0.09) - 0.035, y, z - 0.045, x + d * (wd / 2 - 0.09) + 0.035, y + 1.02 + h, z - 0.005 , 'wood', { color: '#77695a' }); w.B(x - wd / 2, y + 0.98, z - 0.005, x + wd / 2, y + 0.98 + h, z + 0.02, 'paint', { color: '#b9b7aa' }); for (let i = 0, n = Math.round(wd / 0.18); i < n; i++) w.B(x - wd / 2 + wd * i / n + 0.004, y + 0.985, z - 0.022, x - wd / 2 + wd * (i + 1) / n - 0.004, y + 0.975 + h, z - 0.005, 'wood', { collide: false, color: ['#8a7a64', '#77695a', '#80705c'][i % 3] }); for (const q of [0.06, h - 0.13]) w.B(x - wd / 2 + 0.03, y + 0.98 + q, z - 0.044, x + wd / 2 - 0.03, y + 1.05 + q, z - 0.022, 'wood', { collide: false, color: '#6a5d4e' }); w.B(x - 0.035, y + 0.98, z - 0.044, x + 0.035, y + 0.98 + h, z - 0.022, 'wood', { collide: false, color: '#6a5d4e' }); let q = y + 0.98 + h - 0.05; for (const [t, k, c] of rows) { q -= k * 0.875; T(t, x, q, z + 0.032, 's', k, c); q -= k * 0.875; } };
  // --- 正門
  for (const [x, z, a] of [[-3.6, 104.6, 0.12], [3.4, 104.2, -0.1], [-3.4, 98.6, 0.05]]) S('sawhorse', x, z, a); for (const [x, z] of [[-2.2, 104.7], [2.0, 104.4], [-2.1, 98.7]]) P('cone', x, z, x); S('sandbags_a', 5.0, 105.6, 0.1); S('sandbags_b', -7.4, 106.0, 0.05); S('barrier', 9.8, 95.2, 0.12);      // beside the road: it hid the gate
  board(-7.7, 103.6, 2.1, [['入構者は全員  検査を受ける', 0.125, RED], ['車両はここで止まる', 0.13, YEL], ['本館まで 徒歩 3分  ↑', 0.11, BLU]]); T('守衛所', 6.386, 2.45, 103.0, 'w', 0.2, BLU); T('検査済証のない方は通れません', 6.386, 2.1, 100.6, 'w', 0.085, RED);
  P('worklight', 5.7, 98.6, -0.9); S('drum', 5.9, 105.0, 0.4, { tint: '#6a4a34' }); P('trashbag', 6.1, 98.9, 1.0); P('brooms', 6.28, 101.6, -H); P('foldchair', 5.8, 100.4, -1.3);
  // --- 本館正面: turned into a ward before it was shut
  for (const s of [-1, 1]) { S('sandbags_a', s * 5.0, -13.2, H + 0.05 * s); S('sandbags_b', s * 5.0, -14.8, H - 0.04 * s); } S('stretcher', 2.35, -15.62, 0); S('stretcher', 2.98, -15.60, 0.06); P('wheelchair', -2.9, -14.8, 0.8); P('wheelchair', 6.7, -13.2, 2.4); S('tarpheap', 8.8, -13.8, 0.25);
  for (const [x, z, a] of [[-8.9, -15.3, 0.2], [-9.5, -15.2, 1.6], [-9.1, -14.7, 2.9], [-10.1, -15.35, 0.7]]) P('trashbag', x, z, a); P('blankets', -2.4, -15.5, 0.2); P('waterpack', 6.4, -15.4, 0.1); P('waterpack', 6.4, -15.4, 0.16, {}, G(6.4, -15.4) + 0.32); P('brooms', 3.4, -15.72, 0);
  board(-7.0, -11.4, 2.0, [['発熱のある方  ← 検疫テントへ', 0.115, RED], ['本館は関係者のみ', 0.13, BLU]]); T('正面口は閉鎖  車両整備棟へ', -3.1, 1.9, -15.79, 's', 0.10, RED); T('手指の消毒', 3.0, 2.35, -15.79, 's', 0.10, GRN);
  // --- 検疫テント
  board(-74.0, 76.4, 2.2, [['検疫受付', 0.19, GRN], ['A 待機   B 診察   C 隔離', 0.115, BLU], ['家族と離れる方は名札を', 0.10, YEL]]); S('longtable', -76.4, 71.2, 0.08); P('packages', -76.0, 71.2, 0.3, { snow: 0.3 }, G(-76.4, 71.2) + 0.785); P('foldchair', -76.6, 70.2, 0.2); P('foldchair', -75.6, 72.3, 3.0);
  // what was handed out stands by the table, what was taken off people lies against the tent
  { const t = G(-74.7, 71.2); for (let i = 0; i < 6; i++) P('waterpack', -73.55 + 0.42 * (i % 2) + 0.04 * w.hash(i, 1), 70.55 + 0.34 * (i >> 1), 0.1 + 0.12 * w.hash(i, 2)); P('waterpack', -73.36, 70.76, 1.62, {}, t + 0.32); P('jerrycan', -74.45, 71.4, 0.4); P('jerrycan', -74.4, 71.05, 1.1); } S('stretcher', -79.2, 68.9, 0.0, { rx: 0 }); P('wheelchair', -77.9, 73.2, 2.0); S('drum', -73.2, 69.4, 0.2, { tint: '#6a4a34' });
  P('duffel', -79.0, 65.9, 1.5); P('suitcase_b', -78.85, 65.2, 1.7, { dye: 1, tint: '#6a5648' }); P('blankets', -78.7, 64.5, 0.6); P('randoseru', -78.45, 65.75, 2.2); P('trashbag', -70.0, 79.0, 0.4); P('trashbag', -70.35, 79.5, 2.0); P('boots', -67.0, 67.9, 0.1); P('boots', -84.0, 67.95, 0.0);
  // --- 第一倉庫
  T('救援物資 集積所', -67.0, 2.5, -27.88, 's', 0.2, BLU); T('持ち出しは許可証と引き換え', -67.0, 2.12, -27.88, 's', 0.11, RED); S('handtruck', -69.0, -27.3, 0.1); S('pallet', -73.8, -26.9, 0.06); if (has('load_wrap')) w.solid('load_wrap', -73.8, G(-73.8, -26.9) + 0.15, -26.9, 0.06, { snow: 0.9 }, true); S('pallet', -75.4, -26.7, -0.1); P('pallet', -75.4, -26.7, 0.05, {}, G(-75.4, -26.7) + 0.15); P('cartonflat', -65.6, -27.66, 0); P('brooms', -68.0, -27.72, 0); P('trashbag', -64.9, -27.3, 0.8); P('cone', -70.0, -25.6, 0.3); P('cone', -77.6, -25.4, 1.1);
  // --- 宿舎
  T('第二宿舎', -71.4, 2.6, -85.79, 's', 0.22, BLU); T('外出禁止  二十時以降', -71.4, 2.2, -85.79, 's', 0.12, RED); S('bicycle', -76.9, -85.35, H); S('bicycle', -77.7, -85.2, H + 0.12); for (const [x, z, a] of [[-86.4, -85.4, 0.3], [-86.9, -85.3, 1.7], [-86.5, -84.8, 2.6]]) P('trashbag', x, z, a); P('brooms', -72.9, -85.72, 0); P('boots', -75.1, -85.5, 0.1); P('suitcase_a', -72.35, -85.2, 0.12, { dye: 1, tint: '#55677c' }); P('suitcase_b', -72.75, -84.35, 0.5, { dye: 1, tint: '#6a5648' }); P('duffel', -71.75, -84.9, 1.4); P('foldchair', -69.9, -85.1, 0.5); S('drum', -69.0, -85.3, 0.1, { tint: '#5a6a72' });
  stencils(w, L, 2048, 1024);
}

export function facilityMarks(w) {
  if (!w.props.on) return; const M = new Marks(w), g = (x, z) => w.traces.ground(x, z) + 0.016, slush = (x, z, a, b, r = 0, k = 0.6) => M.blob(x, g, z, a, b, r, k, { film: SLUSH, rag: 6.9 }), snow = (x, z, a, b, r = 0, k = 0.8) => M.blob(x, g, z, a, b, r, k, { film: SNOW, rag: 1 });
  const steps = (pts, k = 0.55) => { let n = 0; for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az), ex = (bx - ax) / l, ez = (bz - az) / l; for (let d = 0; d < l; d += 0.4) { const s = ++n % 2 ? 0.14 : -0.14, x = ax + ex * d - ez * s, z = az + ez * d + ex * s; M.blob(x, g, z, 0.08, 0.19, Math.atan2(ex, ez) + 0.14 * Math.sign(s), k * (0.7 + 0.5 * w.hash(n, ax)), { rag: 2.1 }); } } };
  const wheels = (pts, gz = 0.85, k = 0.5) => { for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az), ex = (bx - ax) / l, ez = (bz - az) / l, n = Math.ceil(l / 2.6); for (let j = 0; j < n; j++) for (const s of [-gz, gz]) { const d = (j + 0.5) * l / n; M.blob(ax + ex * d - ez * s, g, az + ez * d + ex * s, 0.24, l / n * 0.66, Math.atan2(ex, ez), k * (0.6 + 0.6 * w.hash(j + i * 9, s * 7)), { film: SLUSH, rag: 0.7 }); } } };
  const foot = (ax, f, a, b, o, k = 0.6) => { M.wall(ax, f, a, b, 0.02, 1.0, o, k, 0); };
  // 正門
  steps([[5.4, 96], [5.6, 101], [4.6, 106], [2, 112]]); steps([[4.9, 95], [4.4, 99.4], [3.4, 102.6], [1.6, 111]], 0.5); wheels([[-1.6, 114], [-1.8, 104], [-3.4, 96], [-9, 92]]); slush(-1.8, 101.4, 1.4, 2.6, 0.1, 0.55); slush(2.2, 107.6, 1.6, 1.4, 0, 0.5); foot('z', 6.38, 99.4, 104.6, -1);
  // 本館正面
  foot('x', -15.79, -35.9, -11.8, 1, 0.55); foot('x', -15.79, -11.6, -1.7, 1, 0.6); foot('x', -15.79, 1.7, 15.9, 1, 0.6); foot('x', -15.79, 16, 35.9, 1, 0.55); steps([[0.3, -15.2], [0.4, -10], [-3, -4], [-10, 1]]); steps([[-0.4, -15.4], [-0.6, -9.4], [0.6, -2], [0.8, 8]], 0.5); steps([[0.8, -14.8], [4.2, -10.6], [10, -9]], 0.45); slush(0, -12.6, 1.8, 1.9, 0, 0.62); slush(-1.4, -7.6, 1.6, 2.4, 0.3, 0.5); snow(-4.4, -9.6, 0.8, 2.2, 0.1); snow(4.3, -8.8, 0.7, 2.6, -0.1);
  // 検疫テント
  steps([[-74.6, 60], [-74.8, 66], [-75.6, 70], [-79.8, 73.4], [-83, 78.6]]); steps([[-73.6, 60], [-73.0, 67], [-69, 69.0], [-66.2, 68.0]], 0.5); steps([[-75.0, 71.4], [-81, 69.8], [-83, 68.2]], 0.5); steps([[-74, 77], [-70, 78.2], [-66.4, 78.8]], 0.5); slush(-75.6, 69.0, 1.8, 1.0, 0.2, 0.6); slush(-73.4, 72.8, 2.2, 1.2, 0.5, 0.55); slush(-71.0, 70.6, 1.1, 0.8, 0, 0.55); wheels([[-72.4, 56], [-73.4, 62], [-75.6, 67]], 0.75, 0.45); M.blob(-73.7, g, 73.6, 0.9, 0.8, 0, 0.7, { rag: 0.8 });
  // 第一倉庫
  foot('x', -27.89, -92, -83, 1); foot('x', -27.89, -77, -64, 1); foot('z', -63.89, -34.5, -28, 1); wheels([[-80, -29], [-80, -22], [-76, -16], [-66, -12]], 0.95, 0.6); wheels([[-79.4, -29.4], [-79, -23], [-84, -15]], 0.7, 0.5); slush(-79.8, -26.4, 2.2, 1.3, 0, 0.6); steps([[-70, -27.8], [-70.2, -24], [-73, -19], [-74, -12]]); steps([[-69.6, -27.6], [-66, -22], [-60, -18]], 0.5);
  // 宿舎
  foot('x', -85.79, -92, -84, 1); foot('x', -85.79, -79, -74.7, 1); foot('x', -85.79, -73.3, -68, 1); steps([[-74, -85.2], [-74.4, -80], [-72, -72], [-74, -64]]); steps([[-73.7, -85.4], [-76.4, -82], [-79.0, -83.6]], 0.55); steps([[-74.2, -84.8], [-80, -79], [-86.6, -83.8]], 0.5); slush(-74, -83.6, 1.3, 1.6, 0, 0.6);
  for (const [f, a, b] of [[-15.79, -35.9, 35.9], [-27.89, -92, -64], [-85.79, -92, -68]]) for (let x = a + 1; x < b; x += 3.1) if (w.hash(x, f) < 0.55) M.spot('x', f, x + w.hash(f, x), 2.0 + 0.8 * w.hash(x, 2), 0.10, 1.1, 1, 0.35, { film: RUST, rag: 1 });
  M.done();
}
