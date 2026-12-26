// ============================================================
// GREYZONE — 旧第七物流区画: what people left when they went (列・閉めた玄関・止まった荷役), and what fell on it since.
//   zoneWork(w)    while the map is built: things that stand in the way like everything else, boards, painted lines
//   zoneMarks(w)   w.settle, once the ground is there: ash trodden in, damp, rust, what ran down
// Six places: 北検問所 · 管理棟の玄関 · 給油所 · 車庫前 · コンテナヤード · 貨物駅. Looks only beside the solids. Off in 画質「低」 and on phones.
// ============================================================
import { Marks } from './marks.js';
import { stencils } from './lettering.js';
import { line } from './harbor-work.js';

const H = Math.PI / 2, ASH = [0.130, 0.128, 0.119], RUST = [0.120, 0.058, 0.028], OIL = [0.018, 0.017, 0.015], DAMP = [0.034, 0.035, 0.034], NC = { collide: false };
const YEL = ['#c9b54a', '#1c1b18', '#1c1b18'], RED = ['#d9d6c8', '#a3261c', '#a3261c'], BLU = ['#d9d6c8', '#1f3b57', '#1f3b57'], PAPER = ['#cfcab8', '#22211e', null];

export function zoneWork(w) {
  if (!w.props.on) return; const has = (n) => w.props.has(n), G = (x, z) => w.traces.ground?.(x, z) || 0, P = (n, x, y, z, a = 0, o) => has(n) && w.props.add(n, x, y, z, a, { far: 55, ...o }), S = (n, x, y, z, a = 0, o = {}) => has(n) && w.solid(n, x, y, z, a, o, true), L = [], T = (t, x, y, z, f, h, b, o) => L.push({ t, at: [x, y, z], f, h, rib: 0, wear: 0.6, board: b, ...o });
  // --- 管理棟: closed up in a hurry. Boards over two windows, the last notice, what could not be carried
  const Z = -79.79; for (const [x, k] of [[84, 0], [100, 1]]) for (let i = 0; i < 4; i++) { const y = 1.04 + i * 0.33, a = -0.03 + 0.06 * w.hash(i, x); if (i === 2 && k) continue; w.B(x - 1.08 + 0.1 * w.hash(i, x, 3), y + a, Z, x + 1.06 - 0.12 * w.hash(i, x, 4), y + a + 0.19, Z + 0.035, 'wood', { ...NC, color: i % 2 ? '#8b7a62' : '#6f6352' }); }
  T('管理棟は閉鎖しました', 97.95, 2.04, Z + 0.012, 's', 0.13, RED); T('避難バス  北検問所へ  →', 97.95, 1.72, Z + 0.012, 's', 0.13, BLU); for (const [n, x, y, r] of [['flyer', 90.98, 1.52, 0.04], ['flyer', 91.24, 1.40, -0.06], ['poster_c', 94.62, 1.62, 0.02]]) P(n, x, y, Z - 0.026, 0, { rz: r });
  P('brooms', 88.2, 0, -79.68, 0); S('tarpheap', 97.6, 0, -78.9, H + 0.1); P('suitcase_a', 90.55, 0, -79.45, 0.2, { dye: 1, tint: '#5a4638' }); P('duffel', 90.6, 0, -78.9, 1.1); S('sawhorse', 95.6, 0, -77.4, 0.12); P('trashbag', 99.6, 0, -79.35, 0.4); P('trashbag', 100.15, 0, -79.25, 2.1); P('cartonflat', 87.0, 0, -79.62, 0.0); P('cone_b', 95.2, 0, -78.2, 0.9); P('worklight', 88.9, 0, -78.6, 0.7);
  // --- 給油所: the queue for the last of the fuel stands where it stood; numbers, a rope, the notice that ended it
  // … put down two and three together by those who came together, some knocked over in the end; wide gaps, the lane beside it stays free
  for (const [n, x, z, a, down] of [['jerrycan', 100.96, 101.05, 1.5], ['jerrycan_red', 101.26, 100.86, 1.9], ['jerrycan', 100.86, 100.62, 0.6, 1], ['foldchair', 100.98, 98.35, 2.5], ['jerrycan', 101.34, 97.98, 1.2], ['jerrycan_red', 100.92, 95.02, 2.6, 1], ['jerrycan', 101.22, 94.72, 1.7]]) P(n, x, down ? 0.09 : 0, z, a, down ? { rz: H } : {});
  S('sawhorse', 98.6, 0, 99.2, 0.08); S('sawhorse', 109.8, 0, 99.0, -0.1); P('cone', 97.3, 0, 99.1, 0.2); P('cone', 111.3, 0, 98.9, 1.4); P('cone_b', 113.0, 0, 97.4, 2.0);
  for (const [x, z] of [[96, 100], [112, 100]]) { T('給油停止', x, 1.95, z - 0.212, 'n', 0.20, RED); T('本日分は終了しました', x, 1.66, z - 0.212, 'n', 0.075, PAPER); T('給油停止', x, 1.95, z + 0.212, 's', 0.20, RED); } for (const [x, z] of [[96, 108], [112, 108]]) T('エンジン停止', x, 1.95, z - 0.212, 'n', 0.15, YEL);
  for (const x of [98.9, 101.1, 106.9, 109.1]) line(w, x, 98.4, x, 107.4, 0.10, ['#b7b19c', '#8d8975'], 0.35, 0.012); P('hose', 100.0, 0.16, 104.0, 0.3);
  // --- 車庫前
  for (const x of [101.35, 108, 114.7, 121.3]) line(w, x, 27.2, x, 33.4, 0.11, ['#b7b19c', '#8d8975'], 0.4, 0.012); for (let i = 0; i < 4; i++) { P('tyre', 107.92 + 0.03 * (i % 2), 0.205 * i, 27.05, i); } w.late(() => w.phys.addBox(107.5, 0, 26.65, 108.34, 0.8, 27.45, 'rubber', {}));
  S('toolcart', 101.0, 0, 27.0, 0); P('jerrycan', 100.4, 0, 27.0, 0.3); P('rim', 114.9, 0, 26.95, 0.2); P('cone', 111.4, 0, 28.0, 0.5); [1, 2, 3, 4].forEach((n, i) => L.push({ t: String(n), at: [104.8 + i * 6.65, 3.0, 26.64], f: 's', h: 0.55, rib: 0, wear: 0.55, col: '#d8d2bd' })); T('車両誘導中  徐行', 121.0, 1.7, 26.62, 's', 0.15, YEL);
  // --- 北検問所: the last line people stood in
  for (let i = 0; i < 4; i++) { S('sawhorse', 0.78, 0, -149.0 - i * 1.9, H + 0.08 * (w.hash(i, 2) - 0.5)); } for (const [n, x, z, a, o, up] of [['suitcase_a', 5.62, -145.7, 1.45, { dye: 1, tint: '#55677c' }], ['suitcase_b', 5.86, -146.75, 1.2, { dye: 1, tint: '#6a5648' }], ['randoseru', 5.42, -147.35, 0.4], ['suitcase_a', 5.70, -147.95, 1.66, { dye: 1, tint: '#6b3a30' }], ['duffel', 5.78, -148.55, 0.2], ['blankets', 5.78, -148.55, 0.4, {}, 0.27], ['wheelchair', 5.55, -149.55, 2.9], ['waterpack', 6.86, -149.55, 0.1], ['waterpack', 6.88, -149.95, 0.2], ['duffel', 7.35, -152.35, 1.5]]) P(n, x, G(x, z) + (up || 0), z, a, o);
  T('一列に並んでお待ちください', 8.98, 1.96, -152.888, 's', 0.10, BLU); T('身分証  手荷物  検査', 8.98, 2.24, -152.888, 's', 0.14, YEL); T('出構  車両', -6.5, 2.1, -149.588, 's', 0.13, BLU); T('歩行者', 6.3, 2.1, -149.588, 's', 0.13, BLU);
  // --- コンテナヤード: the crane stopped with a box in the air; dunnage, straps, chocks
  P('planks', -88.6, G(-88.6, 27.9), 27.9, 0.05); P('planks', -98.6, G(-98.6, 34.6), 34.6, 1.8); S('spool', -91.4, G(-91.4, 41.9), 41.9, 0.4); P('cone', -88.0, G(-88, 37.2), 37.2, 0.4); P('cone', -93.4, G(-93.4, 34.4), 34.4, 1.1); P('cone_b', -99.4, G(-99.4, 27), 27, 2.2); P('cables', -93.6, G(-93.6, 32), 32, 0.4);
  for (const [t, x, z] of [['吊り荷の下に入るな', -112.6, 38.79], ['二段積みまで', -127, 38.79]]) T(t, x, 1.75, z, 'n', 0.17, YEL);
  // --- 貨物駅
  for (const [x, z] of [[-68.0, 117.35], [-73.6, 117.35], [-61.2, 105.35], [-67.4, 111.4]]) { const y = G(x, z); w.B(x - 0.11, y, z - 0.10, x + 0.11, y + 0.15, z + 0.10, 'wood', { ...NC, color: '#8a6a3a' }); }
  P('planks', -78.6, G(-78.6, 121.4), 121.4, H + 0.1); S('handtruck', -77.2, 1.1, 124.6, 0.2); P('cables', -80.6, 1.1, 125.3, 0.8); T('入換中  構内横断禁止', -75.98, 0.72, 125.5, 'e', 0.13, YEL);
  stencils(w, L, 2048, 1024);
}

export function zoneMarks(w) {
  if (!w.props.on) return; const M = new Marks(w), g = (x, z) => w.traces.ground(x, z) + 0.014, ash = (x, z, a, b, r = 0, k = 0.6) => M.blob(x, g, z, a, b, r, k, { film: ASH, rag: 1 }), wet = (x, z, a, b, r = 0, k = 0.6) => M.blob(x, g, z, a, b, r, k, { film: DAMP, rag: 6.8 }), oil = (x, z, a, b, r = 0, k = 0.6) => M.blob(x, g, z, a, b, r, k, { film: OIL, rag: 0.9 }), rust = (x, z, a, b, r = 0, k = 0.5) => M.blob(x, g, z, a, b, r, k, { film: RUST, rag: 0.9 });
  const steps = (pts, k = 0.5) => { let n = 0; for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az), ex = (bx - ax) / l, ez = (bz - az) / l; for (let d = 0; d < l; d += 0.37) { const s = ++n % 2 ? 0.13 : -0.13, x = ax + ex * d - ez * s, z = az + ez * d + ex * s; M.blob(x, g, z, 0.072, 0.18, Math.atan2(ex, ez) + 0.14 * Math.sign(s), k * (0.7 + 0.5 * w.hash(n, ax)), { rag: 2.1 }); } } };
  const foot = (ax, f, a, b, o, k = 0.5) => { M.wall(ax, f, a, b, 0.01, 0.95, o, k, 0); };
  // 管理棟
  foot('x', -79.55, 78.8, 91.4, 1, 0.55); foot('x', -79.55, 93.6, 105.2, 1, 0.55); M.wall('x', -79.8, 78.8, 105.2, 2.6, 3.35, 1, 0, 0.45); M.wall('x', -79.8, 78.8, 105.2, 6.0, 6.85, 1, 0, 0.5);
  ash(89.2, -77.4, 1.9, 0.7, 0.3, 0.7); ash(96.4, -76.0, 2.2, 0.6, -0.1, 0.65); ash(87.6, -69.6, 2.6, 0.7, 0.1, 0.6); ash(98.6, -72.4, 1.4, 2.0, 0, 0.6); wet(91.6, -74.4, 1.2, 2.3, 0.1, 0.55); wet(100.4, -68.2, 2.6, 1.1, 0, 0.5); oil(86, -73.2, 0.9, 1.3, 0, 0.6); oil(95, -72.9, 1.0, 1.5, 0.1, 0.65); rust(95, -73, 1.3, 2.4, 0, 0.45); steps([[92.6, -79.2], [92.2, -75], [90.4, -70.6], [90, -66]]); steps([[92.9, -78.8], [93.2, -76], [98.6, -70.4], [101, -65.6]], 0.45);
  // 給油所
  for (const [x, z, a, b, r] of [[104, 97.0, 6.5, 0.7, 0.02], [97, 97.4, 2.2, 0.8, 0.2], [113.6, 104, 0.8, 3.6, 0], [94.4, 103, 0.8, 3.8, 0.05]]) ash(x, z, a, b, r, 0.7); for (const [x, z] of [[98.2, 103.4], [101.6, 105.2], [106.4, 103.2], [109.8, 105.4]]) { oil(x, z, 1.1, 0.7, x, 0.62); oil(x + 0.5, z - 1.2, 0.4, 0.5, 0, 0.55); } wet(104, 101.8, 2.2, 1.6, 0.3, 0.6); wet(104.4, 109.8, 3.2, 1.0, 0.05, 0.6); wet(99.6, 110.4, 1.6, 0.8, 0.2, 0.5); steps([[101.9, 95], [102.1, 99], [102.2, 102.6]], 0.45);
  for (const x of [96, 112]) for (const z of [100, 108]) for (const s of [-1, 1]) { M.wall('x', z + s * 0.2, x - 0.2, x + 0.2, 0.7, 2.0, s, 0.45, 0); M.wall('z', x + s * 0.2, z - 0.2, z + 0.2, 0.7, 2.0, s, 0.45, 0); }
  // 車庫前
  for (const x of [104.6, 111.3, 118]) { oil(x, 28.6, 1.2, 1.6, 0.1, 0.62); oil(x - 0.7, 31.2, 0.5, 0.9, 0.3, 0.5); M.floor(x - 2.4, 25.4, x + 2.4, 27.2, 0.05, [0.5, 0.5, 0, 0]); } for (const x of [101.4, 108, 114.7, 121.3]) ash(x, 27.3, 1.1, 0.55, 0, 0.7); wet(106.4, 34.6, 2.8, 1.3, 0.1, 0.5); wet(113.8, 36.2, 2.2, 1.1, -0.2, 0.5);
  // 北検問所
  for (const [x, z, a, b, r] of [[-6.2, -154, 0.9, 4.2, 0], [6.4, -148.2, 1.8, 0.8, 0.2], [-2.4, -146.4, 2.4, 0.7, 0.1], [2.8, -159.4, 1.9, 0.8, 0]]) ash(x, z, a, b, r, 0.7); steps([[3.2, -140], [2.7, -147], [2.5, -153], [2.6, -161]], 0.55); steps([[2.4, -141], [2.2, -150], [2.1, -160]], 0.5); steps([[3.8, -143], [3.0, -150], [2.9, -158]], 0.45); oil(-3, -153.4, 1.2, 1.8, 0, 0.6); wet(-2.6, -157.4, 1.4, 2.2, 0.1, 0.55); foot('x', -152.89, 6.9, 11.1, 1, 0.5);
  // コンテナヤード: rust runs from the feet of the boxes, the lift truck's turns
  for (const [x, z, a, b] of [[-106, 38.5, 5.6, 0.5], [-127, 38.5, 5.8, 0.5], [-128, 24.5, 5.8, 0.5], [-124, 7.6, 5.8, 0.5], [-109, 7.6, 3.0, 0.5], [-99, -4.5, 3.0, 0.5]]) rust(x, z, a, b, 0, 0.6); for (const [x, z, a, b, r] of [[-92, 28.6, 3.0, 0.8, 0.5], [-97, 21, 2.6, 0.9, 1.1], [-87, 36.4, 2.2, 0.8, 0.2]]) ash(x, z, a, b, r, 0.6); for (const [x, z, a, b, r] of [[-94.6, 35, 2.6, 1.4, 0.3], [-100.4, 30.4, 2.0, 1.4, 0.8], [-90, 22.4, 2.4, 1.2, 0]]) wet(x, z, a, b, r, 0.6); oil(-108, 28, 0.8, 1.1, 0.4, 0.6);
  // 貨物駅
  M.wall('x', 123.0, -116, -76, 0.0, 1.05, -1, 0.6, 0.1); for (const z of [106.25, 107.75, 112.25, 113.75, 118.25, 119.75]) for (let x = -92; x < -56; x += 6.4) rust(x + 3 * w.hash(x, z), z, 2.6, 0.20, 0, 0.55); for (const x of [-73, -66]) { oil(x, 119, 1.0, 0.8, 0, 0.6); } oil(-64, 107, 1.4, 0.7, 0, 0.5); steps([[-74.4, 121.7], [-86, 121.5], [-98, 121.8]], 0.5);
  M.done();
}
