// ============================================================
// GREYZONE — 霧ヶ崎旧市街: a town people walked out of (尋ね人の貼り紙・置いていった荷・落ち葉・雨の筋).
//   townWork(w)    while the map is built: bags, bicycles, boards that stand in the way; the bills on the walls
//   townMarks(w)   w.settle: fallen leaves, damp at the foot of the walls, puddles
// Six places: 大通りの交差点 · お食事処きりやの前 · 飲み屋の路地 · 駅前広場 · 商店街 · 北の路地とタクシー乗り場. Off in 画質「低」 and on phones.
// ============================================================
import { scraps, bottles, umbrella } from './alley-dress.js';
import { pools } from './pools.js';
import * as THREE from 'three';
import { Marks } from './marks.js';
import { townLights } from './town-models.js';
import { stencils } from './lettering.js';
import { overDoor } from './near-yards.js';

const H = Math.PI / 2, YEL = ['#c9b54a', '#1c1b18', '#1c1b18'], RED = ['#d9d6c8', '#a3261c', '#a3261c'], BLU = ['#d9d6c8', '#1f3b57', '#1f3b57'], GRN = ['#d9d6c8', '#2a6a48', '#2a6a48'];
const WET = [0.024, 0.025, 0.025], RUST = [0.105, 0.052, 0.028], FACE = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

// ---------------------------------------------------------------- bills
let billM = null; const NB = 8;
function billMat() {
  if (billM) return billM; const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 724; const c = cv.getContext('2d'), F = '"Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Yu Gothic", sans-serif', W = 256, Q = 362, T = (t, x, y, s, col = '#23211d', b = 700) => { c.font = `${b} ${s}px ${F}`; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x, y, W - 34); };
  const who = (x, y, k) => { c.fillStyle = '#8f8b80'; c.fillRect(x - 58, y - 62, 116, 132); c.fillStyle = k ? '#4a4640' : '#55504a'; c.beginPath(); c.ellipse(x, y - 14, 25, 31, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(x, y + 66, 50, 46, 0, Math.PI, 0); c.fill(); c.fillStyle = '#b3aa9c'; c.beginPath(); c.ellipse(x, y - 9, 18, 23, 0, 0, 7); c.fill(); };
  const rows = (x, y, n, w = 180) => { c.fillStyle = 'rgba(40,38,34,.72)'; for (let i = 0; i < n; i++) c.fillRect(x - w / 2, y + i * 15, w * (i === n - 1 ? 0.55 : 0.86 + 0.14 * ((i * 7) % 3) / 2), 5); };
  const D = [
    (x, y) => { T('尋ね人', x, y + 38, 46, '#9c2a20'); who(x, y + 140, 0); T('白いコート・赤い鞄', x, y + 238, 20); rows(x, y + 262, 3); T('連絡は 駅の掲示板へ', x, y + 326, 19); }, (x, y) => { T('さがしています', x, y + 36, 30); who(x, y + 134, 1); T('祖父  七十八歳', x, y + 232, 24); T('大通りで はぐれました', x, y + 262, 19); rows(x, y + 286, 3); },
    (x, y) => { c.fillStyle = '#c4a83a'; c.fillRect(x - 122, y + 6, 244, 74); T('給水のお知らせ', x, y + 44, 30); T('十時 〜 十二時', x, y + 120, 32); T('駅前広場', x, y + 164, 34, '#9c2a20'); T('お一人 二リットルまで', x, y + 208, 21); rows(x, y + 244, 5); }, (x, y) => { T('計画停電', x, y + 46, 46, '#1f3b57'); T('旧市街 第二区', x, y + 100, 26); c.strokeStyle = '#33312c'; c.lineWidth = 2; for (let i = 0; i < 5; i++) c.strokeRect(x - 100, y + 134 + i * 34, 200, 34); for (let i = 0; i < 5; i++) T(['月', '火', '水', '木', '金'][i] + '   夜間', x, y + 151 + i * 34, 19); },
    (x, y) => { T('貸店舗', x, y + 62, 56, '#9c2a20'); T('空きあり', x, y + 122, 34); rows(x, y + 166, 4); T('霧ヶ崎不動産', x, y + 262, 25); T('電話は不通', x, y + 302, 19); }, (x, y) => { T('閉店', x, y + 80, 74); T('長い間 ありがとう', x, y + 160, 24); T('ございました', x, y + 192, 24); rows(x, y + 230, 3); T('店主', x, y + 310, 24); },
    (x, y) => { c.fillStyle = '#28577a'; c.fillRect(x - 122, y + 6, 244, 92); T('避難経路', x, y + 52, 44, '#e2dfd2'); T('→  北検問所', x, y + 146, 32); T('荷物は一人一つ', x, y + 196, 26, '#9c2a20'); rows(x, y + 232, 6); }, (x, y) => { T('町内会より', x, y + 40, 28); rows(x, y + 78, 12, 196); T('戸締まり  火の元', x, y + 296, 26, '#9c2a20'); T('声をかけ合って', x, y + 330, 20); } ];
  for (let i = 0; i < NB; i++) { const x0 = (i % 4) * W, y0 = (i >> 2) * Q, h = (k) => { const s = Math.sin(i * 91.7 + k * 12.9898) * 43758.5; return s - Math.floor(s); }; c.save(); c.beginPath(); c.rect(x0 + 3, y0 + 3, W - 6, Q - 6); c.clip(); c.fillStyle = ['#cfcab8', '#c9c4b0', '#d2cdbd', '#c6c3b4'][i % 4]; c.fillRect(x0, y0, W, Q); D[i](x0 + W / 2, y0);
    for (let k = 0; k < 9; k++) { const g = c.createLinearGradient(0, y0, 0, y0 + Q); g.addColorStop(0, 'rgba(92,72,42,.02)'); g.addColorStop(1, `rgba(92,72,42,${0.10 + 0.14 * h(k)})`); c.fillStyle = g; c.fillRect(x0 + W * h(k + 20), y0, 6 + 30 * h(k + 40), Q); } c.strokeStyle = 'rgba(60,52,40,.28)'; c.lineWidth = 1.5; for (const t of [0.5]) { c.beginPath(); c.moveTo(x0, y0 + Q * t); c.lineTo(x0 + W, y0 + Q * t); c.stroke(); } c.restore(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; billM = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, side: THREE.DoubleSide, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); billM.name = 'bills'; return billM;
}
/** Bills pasted in groups: [face, a0, a1, fixed, y, how many]. A corner here and there has come loose. */
function bills(w, L) {
  const P = [], U = [], C = [], N = [], I = []; for (const [f, a0, a1, fix, y, n] of L) { const [nx, nz] = FACE[f], X = f === 'n' || f === 's', rx = f === 's' ? 1 : f === 'n' ? -1 : 0, rz = f === 'e' ? -1 : f === 'w' ? 1 : 0; let a = a0;
    for (let i = 0; i < n; i++) { const h = (k) => w.hash(a0 + i * 1.3, fix + k, k + 1), k = Math.floor(h(1) * NB) % NB, s = 0.21 * (0.88 + 0.3 * h(2)), t = s * 1.414, r = (h(3) - 0.5) * (n > 3 ? 0.17 : 0.09), row = n > 3 ? i % 2 : 0, col_ = n > 3 ? (i >> 1) - (Math.ceil(n / 2) - 1) / 2 : i - (n - 1) / 2, at = (a0 + a1) / 2 + col_ * 0.285 + (h(4) - 0.5) * 0.035 + row * 0.09, Y = y + 0.18 - row * 0.41 + (h(5) - 0.5) * 0.06, g = 0.72 + 0.34 * h(6), v = P.length / 3, loose = h(7), torn = h(8) < 0.2 ? 0.45 + 0.4 * h(9) : 1;
      for (const [p, q] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) { const qq = q < 0 ? -1 + (1 - torn) * 2 * (1 + 0.25 * p) : q, u = p * s / 2, m = qq * t / 2, c = Math.cos(r), S = Math.sin(r), uu = u * c - m * S, mm = u * S + m * c, d = 0.006 + 0.0012 * (i % 4) + (loose < 0.35 && p === 1 && q === -1 ? 0.05 : loose > 0.7 && p === -1 && q === -1 ? 0.035 : 0); P.push((X ? at : fix) + rx * uu + nx * d, Y + mm, (X ? fix : at) + rz * uu + nz * d); U.push(((k % 4) + 0.5 + p * 0.485) / 4, 1 - ((k >> 2) + 0.5 - qq * 0.488) / 2); C.push(g, g * 0.985, g * 0.95); N.push(nx, 0.05, nz); }
      for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const o = v + q * 3 + p; I.push(o, o + 1, o + 3, o + 1, o + 4, o + 3); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); const q = new THREE.Mesh(g, billMat()); q.name = 'bills'; q.receiveShadow = true; w.objects.add(q);
}

// ---------------------------------------------------------------- leaves
let leafM = null;
/** Fallen leaves: [x0, z0, x1, z1, how many, gather] — gather 'n' | 's' | 'e' | 'w': thick at that side; 'o': round the middle. */
function leaves(w, L) {
  if (!leafM) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); c.clearRect(0, 0, 64, 64); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(32, 1); for (const [x, y] of [[37, 17], [49, 11], [46, 25], [62, 27], [50, 36], [54, 48], [38, 45], [32, 57], [26, 45], [10, 48], [14, 36], [2, 27], [18, 25], [15, 11], [27, 17]]) c.lineTo(x, y); c.fill(); c.fillRect(31, 54, 2.4, 10); c.strokeStyle = 'rgba(60,50,40,.65)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(32, 6); c.lineTo(32, 58); for (let i = 0; i < 4; i++) { c.moveTo(32, 18 + i * 10); c.lineTo(17 + i, 11 + i * 10); c.moveTo(32, 18 + i * 10); c.lineTo(47 - i, 11 + i * 10); } c.stroke(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; leafM = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, vertexColors: true, roughness: 0.82, side: THREE.DoubleSide }); leafM.name = 'leaves'; }
  const P = [], U = [], C = [], N = [], I = [], COL = [[0.165, 0.080, 0.030], [0.115, 0.060, 0.028], [0.205, 0.125, 0.045], [0.080, 0.050, 0.028], [0.140, 0.098, 0.050]];
  for (const [x0, z0, x1, z1, n, g] of L) for (let i = 0; i < n * 1.4; i++) { const h = (k) => w.hash(x0 + i * 0.731, z0 + k * 3.1, k + 2); let u = h(1), v = h(2); if (g === 'n') v = v ** 4.5; else if (g === 's') v = 1 - v ** 4.5; else if (g === 'w') u = u ** 4.5; else if (g === 'e') u = 1 - u ** 4.5; else { const r = 0.5 * Math.sqrt(u), a = v * 6.283; u = 0.5 + r * Math.cos(a); v = 0.5 + r * Math.sin(a); }
    const x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * v, y = w.traces.ground(x, z) + 0.008, s = 0.042 + 0.044 * h(3), a = h(4) * 6.283, tilt = (h(5) - 0.5) * 0.9, c = Math.cos(a), q = Math.sin(a), k = COL[Math.floor(h(6) * 4.99)], b = 1.0 + 0.7 * h(7), o = P.length / 3; for (const [p, m] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x + (p * c - m * q) * s, y + Math.max(0, p * tilt) * s + (m > 0 ? 0.008 * h(8) : 0), z + (p * q + m * c) * s); U.push((p + 1) / 2, (m + 1) / 2); C.push(k[0] * b, k[1] * b, k[2] * b); N.push(-tilt * 0.6 * c, 1, -tilt * 0.6 * q); } I.push(o, o + 2, o + 1, o, o + 3, o + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); const q = new THREE.Mesh(g, leafM); q.name = 'leaves'; q.receiveShadow = true; w.objects.add(q);
}

export function townWork(w) {
  if (!w.props.on) return; const has = (n) => w.props.has(n), G = (x, z) => w.traces.ground?.(x, z) || 0, P = (n, x, z, a = 0, o, y) => has(n) && w.props.add(n, x, y ?? G(x, z), z, a, { far: 55, ...o }), S = (n, x, z, a = 0, o = {}) => has(n) && w.solid(n, x, G(x, z), z, a, o, true), L = [], T = (t, x, y, z, f, h, b) => L.push({ t, at: [x, y, z], f, h, rib: 0, wear: 0.6, board: b });
  const bags = (x, z, n, s = 1) => { for (let i = 0; i < n; i++) P('trashbag', x + s * (0.34 * i + 0.1 * w.hash(i, x)), z + 0.22 * (w.hash(i, z) - 0.3), 6.28 * w.hash(i, 3)); };
  // --- お食事処きりや
  bags(10.2, -47.45, 4); P('cartonflat', 16.4, -47.72, 0); S('bicycle', 17.3, -47.35, H + 0.06); P('producebox', 6.35, -47.5, 0.08); P('producebox', 5.6, -47.45, -0.1); P('brooms', 7.05, -47.78, 0); P('litter', 4.2, -46.95, 2.1); S('deadplant', 9.95, -47.5, 0.2);
  T('準備中', 9.98, 1.60, -47.838, 's', 0.13, RED); T('断水のため  休ませていただきます', 5.1, 2.05, -47.838, 's', 0.085, ['#cfcab8', '#22211e', null]);
  // --- 路地
  bags(31.9, -48.42, 3); P('cartonflat', 36.9, -48.28, Math.PI); P('trashcan', 30.4, -48.5, 0.2); P('boxes_open', 38.6, -51.5, 0.2);
  { const Q = pools(w); Q.door(33.5, -51.75, 0, 1, 1.0, 3.6, 1.5, '#ffbe84', 2.6); for (const x of [31.6, 35.4]) { Q.spot(x, -51.0, 1.7, 0.75, '#ff6a40'); Q.wall('x', -51.84, x, 2.05, 1.5, 1.5, 1, 1.5, '#ff5c34'); }
    for (const [x, k] of [[32.8, 1], [40.0, 0.9]]) { Q.spot(x, -50, 2.0, 0.34 * k, '#ff6a44'); Q.wall('x', -48.16, x, 2.7, 1.7, 1.3, -1, 0.55 * k, '#ff6038'); }      // under the lanterns that still burn
    overDoor(w, 24.16, 2.62, -50.7, 1, 0, 9, 12); Q.spot(25.0, -50.7, 2.6, 0.7, '#ffc88c'); Q.wall('z', 24.17, -50.7, 2.2, 1.7, 1.9, 1, 0.9, '#ffc88c');      // one lamp where the lane comes out
    Q.wall('x', -51.84, 33.5, 3.1, 2.6, 1.1, 1, 0.9, '#ffb87a');
    // they left in the middle of an evening: a stool went over in the door, a case with it, an umbrella nobody came back for
    P('barchair', 35.95, -51.30, 0.9, { rx: H }, G(35.95, -51.3) + 0.19); P('beercase_e', 31.44, -51.42, 0.35, { rz: H, dye: 1, tint: [0.48, 0.32, 0.10] }, G(31.4, -51.4) + 0.236); P('producebox', 37.3, -51.55, 0.12); umbrella(w, 36.75, -51.02, 0.5);
    bottles(w, [[31.72, -51.12, 0.7], [31.95, -51.36, 2.2], [31.58, -50.86, 1.5], [32.15, -51.62, 1.62], [30.05, -48.95, 0.4], [32.75, -48.36, 1.7], [28.9, -51.62, 1.45], [28.6, -51.40, 0.2], [37.9, -48.42, 1.5]]);
    scraps(w, [[30.95, -48.62, 0.30], [31.25, -48.36, 0.22], [33.1, -48.34, 0.34], [33.55, -48.50, 0.20], [34.9, -48.36, 0.26], [36.2, -48.42, 0.36], [37.4, -48.60, 0.24], [38.3, -48.34, 0.30], [39.4, -48.50, 0.22], [28.85, -51.05, 0.28], [29.15, -51.62, 0.34], [30.4, -51.05, 0.20], [31.05, -51.62, 0.26], [35.05, -51.66, 0.24], [36.35, -51.68, 0.32], [38.1, -51.40, 0.28], [39.3, -51.70, 0.34], [40.6, -51.62, 0.24], [24.6, -51.2, 0.30], [24.5, -49.0, 0.26], [27.4, -48.4, 0.32], [28.6, -48.3, 0.24], [35.3, -49.35, 0.21], [26.2, -50.9, 0.22]]); }
  // --- 大通り
  S('sawhorse', -3.0, -2.2, 0.2); S('sawhorse', -1.2, -2.0, -0.1); P('cone', -4.6, -2.1, 0.4); P('cone', 0.4, -1.8, 1.7); P('cone_b', 1.7, -2.8, 0.7);  P('litter', 3.4, 2.4, 0.4); P('litter', 21.6, -3.2, 2.9); P('papers', -7.8, -3.4, 0.6);
  T('この先 通行止め', -20.2, 2.3, 10.988, 'n', 0.22, RED); T('地下鉄 運転見合わせ', -20.2, 1.92, 10.988, 'n', 0.15, YEL); T('避難は 北の路地から  →', 27.6, 2.12, 10.944, 'n', 0.17, BLU);
  // --- 駅前広場
  for (const [n, x, z, a, up] of [['waterpack', -17.0, -33.5, 0.1], ['waterpack', -17.02, -33.9, 0.16], ['waterpack', -17.4, -33.66, 1.6], ['waterpack', -17.05, -33.7, 0.3, 0.32], ['jerrycan', -14.3, -33.4, 1.5], ['jerrycan', -14.28, -33.75, 1.7], ['jerrycan', -13.95, -33.55, 1.2]]) P(n, x, z, a, {}, G(x, z) + (up || 0)); S('sawhorse', -22.6, -31.4, H); S('longtable', -15.6, -33.6, 0.05); P('foldchair', -15.2, -34.6, 0.2); P('foldchair', -16.4, -34.5, -0.3); P('packages', -15.4, -33.6, 0.3, {}, G(-15.6, -33.6) + 0.785); S('bicycle', -29.45, -39.4, 0.05); S('bicycle', -29.3, -40.7, 0.1); bags(-29.5, -31.9, 2); P('litter', -19.6, -28.6, 0.4); P('papers', -13.4, -36.2, 0.4);
  T('給水所', -29.838, 2.62, -34.6, 'e', 0.30, BLU); T('十時〜十二時  お一人二リットル', -29.838, 2.22, -34.6, 'e', 0.085, YEL);
  // --- 商店街 (内)
  P('litter', -29.6, 29.2, 0.5); P('litter', -22.4, 36.0, 2.0); P('cartonflat', -30.2, 43.72, Math.PI); bags(-29.6, 43.4, 3); P('handtruck', -33.0, 22.0, 0.6); P('boxes_open', -34.0, 21.4, 0.2); P('producebox', -30.2, 28.0, 0.4); P('producebox', -30.1, 28.05, 0.5, {}, G(-30.2, 28) + 0.17); P('producebox', -22.6, 30.6, 1.3); P('tarpheap', -40.6, 29.6, 0.2);
  T('安売り  本日限り', -25.1, 2.55, 20.115, 's', 0.2, RED); T('出口', -44.1 + 0.215, 3.0, 24.0, 'e', 0.24, GRN);
  // --- 北の路地・タクシー乗り場
  bags(-14.6, -78.6, 4, 0.02); bags(-14.75, -80.4, 2, 0.05); P('producebox', -14.7, -82.4, H); S('sawhorse', -22.9, -86.8, 0.15); P('cone', -21.2, -86.7, 0.4); P('cone', -17.4, -86.8, 1.2); S('bicycle', -25.4, -85.0, 0.03);
  T('北の路地  この先 検問', -25.988, 2.3, -81.0, 'e', 0.17, BLU); T('徒歩のみ', -25.988, 1.98, -81.0, 'e', 0.13, YEL);
  // they waited in the light of the car
  for (const [n, x, z, r, o, up] of [['suitcase_a', 53.45, 84.95, 0.7, { dye: 1, tint: '#5f7288' }], ['suitcase_b', 53.35, 83.95, 1.1, { dye: 1, tint: '#7a6450' }], ['duffel', 54.15, 84.55, 0.5], ['foldchair', 53.05, 85.55, 2.4], ['suitcase_a', 52.85, 84.45, 1.9, { dye: 1, tint: '#74463a' }]]) P(n, x, z, r, o, G(x, z) + (up || 0)); P('litter', 54.7, 83.5, 0.7); townLights(w).spot(53.5, 1.15, 83.7, 7, 5);
  bills(w, [['n', -16.6, -14.6, 10.944, 2.02, 3], ['s', 4.6, 7.0, -47.843, 1.52, 5], ['s', 10.1, 11.9, -47.843, 1.5, 6], ['s', 16.0, 18.0, -47.843, 1.55, 6], ['s', 21.9, 23.8, -47.843, 1.5, 5], ['e', -51.3, -48.4, 24.157, 1.55, 7], ['n', 33.1, 34.9, -48.157, 1.55, 4], ['n', 30.1, 31.3, -48.157, 1.5, 3], ['n', -25.8, -23.0, 10.988, 1.5, 8], ['n', -18.15, -17.05, 10.988, 1.52, 5], ['n', 22.4, 24.6, 10.988, 1.5, 6], ['n', 26.2, 29.0, 10.944, 1.42, 7],
    ['e', -35.3, -33.8, -29.843, 1.5, 6], ['e', -38.5, -37.7, -29.843, 1.5, 3], ['e', -31.0, -30.2, -29.843, 1.5, 3], ['e', -19.4, -16.3, -30.843, 1.55, 8], ['e', -22.6, -21.6, -30.843, 1.5, 4], ['w', -77.8, -76.3, -14.158, 1.5, 6], ['w', -84.8, -83.0, -14.158, 1.55, 5], ['e', -87.6, -84.0, -25.990, 1.5, 7], ['e', -79, -76.4, -25.990, 1.6, 5]].filter((q) => q[2] > q[1]));
  stencils(w, L, 2048, 1024);
}

export function townMarks(w) {
  if (!w.props.on) return; const M = new Marks(w), g = (x, z) => w.traces.ground(x, z) + 0.012, wet = (x, z, a, b, r = 0, k = 0.7) => M.blob(x, g, z, a, b, r, k, { film: WET, rag: 6.8 }), foot = (ax, f, a, b, o, k = 0.55, h = 0.9) => M.wall(ax, f, a, b, g(ax === 'x' ? (a + b) / 2 : f + o * 0.3, ax === 'x' ? f + o * 0.3 : (a + b) / 2), h, o, k, 0);
  leaves(w, [[0.2, -47.85, 7.2, -46.4, 90, 'n'], [9.8, -47.85, 23.8, -46.2, 170, 'n'], [24.15, -51.4, 25.6, -48.2, 40, 'w'], [30.0, -49.4, 39, -48.1, 90, 's'], [-26.4, 9.4, -14.1, 10.9, 130, 's'], [22, 9.4, 30, 10.9, 90, 's'], [-18.8, -32.4, -13.2, -27.6, 150, 'o'], [-19, -42.6, -13, -37.4, 130, 'o'], [-11, -16.4, -5, -11.6, 130, 'o'], [5, -16.4, 11, -11.6, 130, 'o'], [13.2, -42.4, 18.8, -37.6, 130, 'o'], [-29.9, -41.4, -28.4, -30.2, 120, 'w'], [-30.9, -24.9, -29.3, -16.2, 90, 'w'], [-15.8, -88, -14.2, -76, 120, 'e'], [-26, -88, -24.4, -76, 110, 'w'], [44, 60, 45.6, 76, 80, 'w'], [2, 17, 9, 24, 130, 'o'], [-34, -8.6, 34, -6.9, 200, 'n'], [-34, 6.9, 34, 8.6, 200, 's']]);
  for (const [ax, f, a, b, o] of [['x', -47.85, 0.1, 7.3, 1], ['x', -47.85, 9.7, 24, 1], ['z', 24.15, -51.5, -48.1, 1], ['x', -48.15, 30, 39.6, -1], ['x', 10.95, -26.5, -14, -1], ['x', 10.95, 22, 30, -1], ['z', -29.85, -41.4, -30, 1], ['z', -30.85, -24.9, -16, 1], ['z', -14.15, -88, -76, -1], ['z', -25.95, -88, -76, 1], ['z', 44.05, 60, 76, 1], ['x', 19.9, -44, -31.8, -1], ['x', 19.9, -28.2, -22, -1]]) { foot(ax, f, a, b, o); for (let x = a + 0.8; x < b; x += 2.7) if (w.hash(x, f) < 0.6) M.spot(ax, f, x + w.hash(f, x), 2.1 + 0.9 * w.hash(x, 2), 0.09, 1.15, o, 0.36, { film: RUST, rag: 1 }); }
  for (const [x, z, a, b, r] of [[8.4, -46.2, 1.8, 0.9, 0.1], [14.6, -45.2, 2.2, 1.0, 0], [20.4, -45.6, 1.7, 0.8, 0.3], [30.2, -51.42, 0.80, 0.24, 0], [-8, 4.8, 3.2, 1.0, 0.05], [6.4, -4.6, 3.0, 1.0, 0], [-20.6, -5.0, 2.8, 1.0, 0], [18, 4.6, 2.6, 0.9, 0.1], [-18.6, -30.2, 1.8, 1.1, 0.2], [-22.4, -34.0, 2.1, 1.2, 0.5], [55.6, 82.4, 2.2, 1.3, 0.3]]) wet(x, z, a, b, r);
  { // the lane in front of the tavern: dirt where it has a reason to be. The foot of both walls, behind and under the cases, under the bags, the way the water takes, the step everybody crossed
    const D = [0.040, 0.034, 0.025], y = g(33, -50), mud = (x, z, a, b, r, k, rag = 1.3) => M.blob(x, g, z, a * 1.15, b * 1.35, r, Math.min(1, k * 1.35), { film: D, rag });
    M.floor(24.3, -48.72, 40, -48.15, y, [0, 0, 0.95, 0.95]); for (const [a, b] of [[28.0, 32.4], [34.6, 46]]) M.floor(a, -51.85, b, -51.38, y, [0.95, 0.95, 0, 0]);
    for (let i = 0; i < 15; i++) { const x = 24.8 + i * 1.02, h = w.hash(i, 77); mud(x, -48.30 - 0.05 * h, 0.55 + 0.4 * h, 0.10 + 0.12 * h, 0.03 * (h - 0.5), 0.75); if (h > 0.5) M.spot('x', -48.15, x, 0.18, 0.5, 0.16 + 0.2 * h, -1, 0.7, { film: [0.034, 0.040, 0.022], rag: 1.4 }); }
    M.wall('x', -51.85, 29.3, 31.7, 0.02, 1.35, 1, 0.75, 0); mud(30.2, -51.5, 0.95, 0.42, 0, 0.85); mud(31.55, -51.35, 0.55, 0.34, 0.3, 0.6); mud(32.4, -48.45, 0.95, 0.36, 0, 0.85); mud(31.3, -48.75, 0.5, 0.16, 0.5, 0.6); mud(30.4, -48.55, 0.46, 0.44, 0, 0.7); mud(33.5, -51.35, 0.85, 0.30, 0, 0.42);
    for (const [x, z, n] of [[30.18, -51.52, 5], [30.72, -51.50, 3], [29.64, -51.55, 2]]) { const t = 0.022 + n * 0.235; M.wall('x', z + 0.200, x - 0.236, x + 0.236, 0.03, Math.min(t, 0.62), 1, 0.72, 0, [0.020, 0.016, 0.010]); M.wall('z', x + 0.252, z - 0.186, z + 0.186, 0.03, Math.min(t, 0.62), 1, 0.72, 0, [0.020, 0.016, 0.010]);
      for (let i = 0; i < n; i++) { const c = 0.022 + i * 0.235 + 0.12, h = w.hash(i, x); M.spot('x', z + 0.204, x + 0.3 * (h - 0.5), c, 0.16 + 0.12 * h, 0.05 + 0.07 * w.hash(x, i), 1, 0.95, { film: i < 2 ? D : [0.115, 0.100, 0.072], rag: 1.4 }); M.spot('z', x + 0.256, z + 0.2 * (h - 0.5), c, 0.14, 0.09, 1, 0.9, { film: i < 2 ? D : [0.115, 0.100, 0.072], rag: 1.4 }); } } }
  M.done();
}
