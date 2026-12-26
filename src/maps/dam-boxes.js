// ============================================================
// GREYZONE — 灰沢ダム: what the loot boxes look like.
// src/loot.js places plain boxes (body, hinged lid, collision, opening). Here each of them gets a real shape: boards with
// gaps and nails, pressed steel with worn edges, latches, handles, labels, an inside that shows when the lid goes up.
// Only the look changes: the plain meshes stay in the tree (they are what the opening test measures) but are not drawn.
// Three looks per kind; geometry is shared by all boxes of one look. Front = +z, origin = middle of the footprint.
// ============================================================
import * as THREE from 'three';
import { Builder } from './dam-kit.js';
import { mulberry32 } from '../noise.js';

const UV = { steel: 0.9, cedar: 0.6, cloth: 1.6, solid: 0.5 }, _c = new THREE.Color();
/** Colour × k (in display space), as a hex string. */
const T = (hex, k) => { _c.set(hex); const f = (v) => Math.min(255, Math.max(0, Math.round(v * k))), n = _c.getHex(); return '#' + ((f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0'); };
/** A set of builders, one per material. */
const kit = () => { const B = {}; return { b: (k) => { if (!B[k]) { B[k] = new Builder(0); B[k].uvs = UV[k] || 0.6; } return B[k]; }, lab: [], out() { const L = Object.entries(B).map(([k, q]) => [k, q.build(null).geometry]); if (this.lab.length) L.push(['label', labelGeo(this.lab)]); return L; } }; };

/** Face through 3 or 4 points, turned away from the point `c`. */
function out(B, P, c, col) {
  const [a, b, d] = P, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  if (n[0] * (a[0] - c[0]) + n[1] * (a[1] - c[1]) + n[2] * (a[2] - c[2]) < 0) P.reverse(); if (P.length === 4) B.quad(...P, col); else B.tri(...P, col);
}
/** Box with broken edges: the bevels catch the light and are worn paler than the faces. */
function bev(B, x0, y0, z0, x1, y1, z1, c, b = 0.007, e = T(c, 1.22), open = false) {
  const m = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], lo = [x0, y0, z0], hi = [x1, y1, z1], O = (a, s) => (s > 0 ? hi[a] : lo[a]), I = (a, s) => (s > 0 ? hi[a] - b : lo[a] + b), P = (v) => [v[0], v[1], v[2]];
  for (let a = 0; a < 3; a++) {
    const p = (a + 1) % 3, q = (a + 2) % 3;
    for (const s of [-1, 1]) { if (a === 1 && (s > 0 ? open : open === 'ring')) continue; const F = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const v = []; v[a] = O(a, s); v[p] = I(p, i); v[q] = I(q, j); return P(v); }); out(B, F, m, c); }
    for (const s of [-1, 1]) for (const t of [-1, 1]) { const E = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([i, k]) => { const v = []; v[a] = I(a, i); v[p] = k ? I(p, s) : O(p, s); v[q] = k ? O(q, t) : I(q, t); return P(v); }); out(B, E, m, e); }
  }
  for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) out(B, [[O(0, i), I(1, j), I(2, k)], [I(0, i), O(1, j), I(2, k)], [I(0, i), I(1, j), O(2, k)]], m, e);
}
/** The upper edge of an open box: a flat ring, `i` wide. */
function rim(B, x0, z0, x1, z1, i, y, c) { B.quad([x0, y, z1], [x1, y, z1], [x1 - i, y, z1 - i], [x0 + i, y, z1 - i], c); B.quad([x1, y, z0], [x0, y, z0], [x0 + i, y, z0 + i], [x1 - i, y, z0 + i], c); B.quad([x1, y, z1], [x1, y, z0], [x1 - i, y, z0 + i], [x1 - i, y, z1 - i], c); B.quad([x0, y, z0], [x0, y, z1], [x0 + i, y, z1 - i], [x0 + i, y, z0 + i], c); }
/** One sawn board: the grain of a single board of the texture (14 per tile, along V) runs along the longest side. */
function board(B, lo, hi, c, R) {
  const D = [0, 1, 2].map((a) => hi[a] - lo[a]), L = D.indexOf(Math.max(...D)), u0 = (Math.floor(R() * 14) + 0.12) / 14, du = 0.76 / 14, v0 = R(), m = lo.map((v, a) => (v + hi[a]) / 2);
  for (let n = 0; n < 3; n++) for (const s of [-1, 1]) {
    const p = (n + 1) % 3, q = (n + 2) % 3, V = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => { const v = []; v[n] = s > 0 ? hi[n] : lo[n]; v[p] = i ? hi[p] : lo[p]; v[q] = j ? hi[q] : lo[q]; return v; });
    if (s < 0) V.reverse(); const t = n === L ? p : 3 - n - L, uv = V.map((v) => [u0 + ((v[t] - lo[t]) / D[t]) * du, n === L ? v0 + (v[q] - lo[q]) * 0.12 : v0 + (v[L] - lo[L]) * 0.6]); B.quad(...V, n === L ? T(c, 0.7) : c, uv);
  } void m;
}
/** The four walls and the floor of a box seen from inside. */
function cavity(B, x0, y0, z0, x1, y1, z1, c) { const d = T(c, 0.72); B.quad([x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0], T(c, 0.5)); B.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], c); B.quad([x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1], c); B.quad([x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], d); B.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], d); }
/** Rounded shape of cloth lying on something: flat foot, sharp creases between rounded folds, wavy hem; the weave is laid over it from above. */
function soft(B, cx, y0, cz, w, h, d, c, R, { e = 3.2, yaw = 0, amp = 0.012, nu = 26, f = 9 } = {}) {
  const pw = (v) => Math.sign(v) * Math.abs(v) ** (2 / e), cs = Math.cos(yaw), sn = Math.sin(yaw), a = R() * 9, top = (r) => 0.5 + 0.5 * (1 - r ** e) ** (1 / e), RG = [[0.92, 0], [0.99, 0.2], [1, 0.5], ...[0.965, 0.9, 0.79, 0.66, 0.52, 0.38, 0.24, 0.11].map((r) => [r, top(r)]), [0, 1]], n = RG.length, G = [], U = [];
  RG.forEach(([r, k]) => { const row = [], ur = []; for (let j = 0; j < nu; j++) { const t = (j / nu) * Math.PI * 2, hem = 1 + 0.03 * Math.sin(3 * t + a) + 0.022 * Math.sin(7 * t + a * 2), x = r * hem * pw(Math.cos(t)) * w / 2, z = r * hem * pw(Math.sin(t)) * d / 2, F = 1.3 * Math.abs(Math.sin(x * f * 1.15 + z * f * 0.5 + a + 0.7 * Math.sin(z * 9 + a))) - 0.8 + 0.8 * Math.abs(Math.sin(z * f * 1.6 - x * f * 0.45 + a * 2)) - 0.4; row.push([cx + x * cs + z * sn, y0 + Math.max(0.0015, k * h + amp * F * Math.min(1, k * 1.5)), cz - x * sn + z * cs]); ur.push([(x + Math.cos(t) * h * (1 - k)) * 1.6, (z + Math.sin(t) * h * (1 - k)) * 1.6]); } G.push(row); U.push(ur); });
  const q = (L, i, j) => L[Math.max(0, Math.min(n - 1, i))][(j + nu) % nu], N = (i, j) => { if (i === n - 1) return [0, 1, 0]; const A = q(G, i - 1, j), C = q(G, i + 1, j), D = q(G, i, j - 1), E = q(G, i, j + 1), u = [E[0] - D[0], E[1] - D[1], E[2] - D[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], m = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...m) || 1; return m.map((p) => p / l); };
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < nu; j++) { const V = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]; for (const k of i === n - 2 ? [[0, 2, 3]] : [[0, 1, 2], [0, 2, 3]]) B.tri(...k.map((m) => q(G, ...V[m])), c, k.map((m) => q(U, ...V[m])), null, k.map((m) => N(...V[m]))); }
}
const latch = (S, x, y, z, k = 1) => { bev(S, x - 0.019 * k, y - 0.034 * k, z, x + 0.019 * k, y + 0.012 * k, z + 0.009, '#a9aca6', 0.003, '#cfd1ca'); S.cyl(x - 0.012 * k, y - 0.004, z + 0.011, 0.004, 0.024 * k, '#7f827c', { seg: 6, axis: 'x' }); };
const nail = (B, x, y, z, a) => { const r = 0.0042; if (a === 'z') B.quad([x - r, y - r, z], [x + r, y - r, z], [x + r, y + r, z], [x - r, y + r, z], '#3b352d'); else B.quad([x - r, y, z + r], [x + r, y, z + r], [x + r, y, z - r], [x - r, y, z - r], '#3b352d'); };

// ---------------------------------------------------------------- labels: one small atlas, 4 × 4 cells of 256 × 128
let _lab = null; const J = '"Hiragino Kaku Gothic ProN","Hiragino Sans","Noto Sans JP",sans-serif';
function labelMat() {
  if (_lab) return _lab; const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const c = cv.getContext('2d'), R = mulberry32(91); c.textAlign = 'center'; c.textBaseline = 'middle';
  const cell = (i, f) => { c.save(); c.translate((i % 4) * 256, Math.floor(i / 4) * 128); c.beginPath(); c.rect(2, 2, 252, 124); c.clip(); f(); c.restore(); }, t = (s, x, y, px, col, wt = 800) => { c.fillStyle = col; c.font = `${wt} ${px}px ${J}`; c.fillText(s, x, y); };
  const plate = (bg, bd) => { c.fillStyle = bg; c.fillRect(6, 6, 244, 116); if (bd) { c.strokeStyle = bd; c.lineWidth = 5; c.strokeRect(12, 12, 232, 104); } }, worn = (n = 260) => { c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { c.fillStyle = `rgba(0,0,0,${0.3 + R() * 0.6})`; c.beginPath(); c.ellipse(R() * 256, R() * 128, 0.6 + R() * 3.4, 0.5 + R() * 1.6, R() * 3, 0, 7); c.fill(); } c.globalCompositeOperation = 'source-over'; };
  const K = 'rgba(30,26,20,0.92)', W = 'rgba(222,214,178,0.92)';
  cell(0, () => { t('灰沢ダム', 128, 38, 44, K); t('放流設備 予備品', 128, 88, 27, K, 700); worn(); }); cell(1, () => { c.strokeStyle = K; c.lineWidth = 8; for (const x of [44, 104]) { c.beginPath(); c.moveTo(x, 104); c.lineTo(x, 30); c.moveTo(x - 20, 52); c.lineTo(x, 26); c.lineTo(x + 20, 52); c.stroke(); } t('天地', 192, 42, 42, K); t('無用', 192, 92, 42, K); worn(); }); cell(2, () => { t('取扱注意', 128, 42, 50, 'rgba(150,34,22,0.92)'); t('精密機械 在中', 128, 94, 27, K, 700); worn(); });
  cell(3, () => { t('7.62 AP', 128, 34, 40, W); t('480 発  LOT 44-17', 128, 76, 25, W, 700); t('火気厳禁', 128, 108, 22, W, 700); worn(300); }); cell(4, () => { t('5.56 BALL', 128, 34, 38, W); t('840 発  LOT 51-03', 128, 76, 25, W, 700); t('湿気注意', 128, 108, 22, W, 700); worn(300); }); cell(5, () => { t('TYPE 64', 128, 38, 40, W); t('No. 0417', 128, 86, 32, W, 700); worn(300); });
  cell(6, () => { t('救急', 128, 66, 84, '#1c5c3c'); }); cell(7, () => { plate('#e9e5d6', '#2b4a6a'); t('機械班', 128, 44, 38, '#22303c'); t('工具 No.4', 128, 90, 32, '#22303c', 700); }); cell(8, () => { plate('#e9e5d6', '#7a2a20'); t('電気班', 128, 44, 38, '#3a201c'); t('持出禁止', 128, 90, 32, '#a02a1c'); });
  cell(9, () => { plate('#b99a4e', '#5a4620'); t('大黒金庫', 128, 46, 38, '#2f2410'); t('昭和四十九年製', 128, 90, 24, '#2f2410', 700); }); cell(10, () => { plate('#f0ede2'); t('設計図', 128, 40, 42, '#26241f'); t('昭和50〜53年', 128, 90, 30, '#26241f', 600); }); cell(11, () => { plate('#f0ede2'); t('巡視点検', 128, 40, 42, '#26241f'); t('平成元〜9年', 128, 90, 30, '#26241f', 600); });
  cell(12, () => { plate('#f0ede2'); t('用地補償', 128, 40, 42, '#26241f'); t('持出厳禁', 128, 90, 30, '#a5281c', 700); }); cell(13, () => { plate('#f0ede2'); t('堆砂測量', 128, 40, 42, '#26241f'); t('雨量日報', 128, 90, 30, '#26241f', 600); }); cell(14, () => { plate('#d8d4c4'); t('監視端末 2', 128, 42, 36, '#26241f', 700); t('備品 H-0231', 128, 90, 28, '#26241f', 600); });
  cell(15, () => { t('灰沢建設', 128, 62, 48, 'rgba(236,232,214,0.95)'); });
  const x = new THREE.CanvasTexture(cv); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; _lab = new THREE.MeshStandardMaterial({ map: x, transparent: true, depthWrite: false, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); return _lab;
}
function labelGeo(L) {
  const p = [], n = [], u = []; for (const [i, x, y, z, w, h, axis = 'z', rot = 0] of L) {
    const U0 = (i % 4) / 4 + 0.004, U1 = U0 + 0.242, V1 = 1 - Math.floor(i / 4) / 4 - 0.008, V0 = V1 - 0.234, cs = Math.cos(rot), sn = Math.sin(rot), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const s = (a * w / 2) * cs - (b * h / 2) * sn, t = (a * w / 2) * sn + (b * h / 2) * cs; return axis === 'z' ? [x + s, y + t, z] : axis === 'y' ? [x + s, y, z - t] : [x, y + t, z - s]; }), uv = [[U0, V0], [U1, V0], [U1, V1], [U0, V1]];
    for (const k of [0, 1, 2, 0, 2, 3]) { p.push(...q[k]); n.push(...(axis === 'z' ? [0, 0, 1] : axis === 'y' ? [0, 1, 0] : [1, 0, 0])); u.push(...uv[k]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return g;
}

/** Boarded box: used for the wooden crate and the painted ammunition chest. */
function boarded(R, w, h, d, lt, c, { rows = 4, over = 0, strap = null, rope = '#8b7a58', label, lid = [1, 0.3] }) {
  const A = kit(), L = kit(), W = A.b('cedar'), S = A.b('steel'), H = h - lt, X = w / 2, Z = d / 2, t = 0.02, tone = () => T(c, 0.82 + R() * 0.34); A.b('solid').box(-X + t + 0.004, 0.012, -Z + t + 0.004, X - t - 0.004, H - 0.03, Z - t - 0.004, '#16120c', 't'); cavity(W, -X + 0.04, 0.05, -Z + 0.04, X - 0.04, H - 0.004, Z - 0.04, T(c, 0.62));
  for (const s of [-1, 1]) W.quad(...(s > 0 ? [[-X + 0.02, H - 0.004, Z - 0.02], [X - 0.02, H - 0.004, Z - 0.02], [X - 0.02, H - 0.004, Z - 0.04], [-X + 0.02, H - 0.004, Z - 0.04]] : [[-X + 0.02, H - 0.004, -Z + 0.04], [X - 0.02, H - 0.004, -Z + 0.04], [X - 0.02, H - 0.004, -Z + 0.02], [-X + 0.02, H - 0.004, -Z + 0.02]]), T(c, 0.9));
  for (let i = 0; i < rows; i++) {
    const y0 = 0.008 + (i * (H - 0.008)) / rows, y1 = 0.008 + ((i + 1) * (H - 0.008)) / rows - 0.005 - R() * 0.003;
    for (const s of [-1, 1]) { const j = R() * 0.003; board(W, [-X + 0.012, y0, s > 0 ? Z - 0.034 : -Z + 0.016 + j], [X - 0.012, y1, s > 0 ? Z - 0.016 - j : -Z + 0.034], tone(), R); board(W, [s > 0 ? X - 0.034 : -X + 0.014, y0, -Z + 0.034], [s > 0 ? X - 0.014 : -X + 0.034, y1, Z - 0.034], tone(), R); for (const q of [-1, 1]) for (const e of [0.3, 0.72]) nail(S, q * (X - 0.045), y0 + (y1 - y0) * e, s > 0 ? Z + 0.0006 : 0, 'z'); }
  }
  for (const s of [-1, 1]) for (const q of [-1, 1]) { const x0 = q > 0 ? X - 0.082 : -X + 0.004; board(W, [x0, 0, s > 0 ? Z - 0.016 : -Z], [x0 + 0.078, H - 0.002, s > 0 ? Z : -Z + 0.016], tone(), R); if (strap) for (const y of [0.02, H - 0.05]) { bev(S, q > 0 ? X - 0.1 : -X - 0.0015, y, s > 0 ? Z - 0.1 : -Z - 0.0015, q > 0 ? X + 0.0015 : -X + 0.1, y + 0.034, s > 0 ? Z + 0.0015 : -Z + 0.1, strap, 0.002); } }
  // rope handles through a cleat on both ends
  for (const s of [-1, 1]) { const x = s * (X - 0.014), y = H * 0.66; board(W, [s > 0 ? x : x - 0.016, y - 0.03, -0.15], [s > 0 ? x + 0.016 : x, y + 0.03, 0.15], tone(), R); const P = []; for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; P.push([x + s * (0.014 + Math.sin(a) * 0.017), y - 0.01 - Math.sin(a) * 0.075, Math.cos(a) * 0.1]); } A.b('cloth').tube(P, 0.0105, rope, 7); }
  A.lab.push([label, 0, H * 0.52, Z - 0.0145, Math.min(0.5, w * 0.5), Math.min(0.25, w * 0.25), 'z', (R() - 0.5) * 0.02]);
  { const Q = L.b('cedar'), n = 5, X1 = X + over / 2, z0 = -over / 2, z1 = d + over / 2; for (let i = 0; i < n; i++) board(Q, [-X1 + R() * 0.004, 0.016, z0 + (i * (z1 - z0)) / n + 0.002], [X1 - R() * 0.004, lt - 0.018, z0 + ((i + 1) * (z1 - z0)) / n - 0.002 - R() * 0.002], tone(), R); for (const q of [-1, 1]) { const x = q * X * 0.66; board(Q, [x - 0.04, lt - 0.018, z0 + 0.012], [x + 0.04, lt, z1 - 0.012], tone(), R); for (let i = 0; i < n; i++) for (const e of [-0.02, 0.022]) nail(L.b('steel'), x + e, lt + 0.0006, z0 + ((i + 0.5) * (z1 - z0)) / n, 'y'); } Q.quad([-X1 + 0.02, 0.015, z0 + 0.02], [X1 - 0.02, 0.015, z0 + 0.02], [X1 - 0.02, 0.015, z1 - 0.02], [-X1 + 0.02, 0.015, z1 - 0.02], T(c, 0.5)); board(Q, [-X + 0.05, 0.0, 0.02], [X - 0.05, 0.016, 0.06], T(c, 0.7), R); board(Q, [-X + 0.05, 0.0, d - 0.075], [X - 0.05, 0.016, d - 0.045], T(c, 0.7), R); if (strap) for (const q of [-1, 1]) { bev(L.b('steel'), q * X * 0.3 - 0.022, 0.004, z1 - 0.004, q * X * 0.3 + 0.022, lt - 0.004, z1 + 0.004, strap, 0.002); } L.lab.push([lid[0], 0.02, lt - 0.0165, d * 0.5, w * lid[1], w * lid[1] * 0.5, 'y', (R() - 0.5) * 0.06]); }
  if (strap) for (const q of [-1, 1]) latch(S, q * X * 0.3, H - 0.012, Z, 1.15);
  return [[-1, A], [0, L]];
}

const KINDS = {
  crate(R, v) { return boarded(R, 0.9, 0.62, 0.62, 0.06, ['#ab9b82', '#9b9285', '#8e8068'][v], { label: [0, 2, 1][v], lid: [[1, 0, 0][v], 0.34] }); },
  military(R, v) { return boarded(R, 1.1, 0.55, 0.6, 0.08, ['#7b8458', '#6d7450', '#8b8460'][v], { rows: 4, over: 0.03, strap: '#4c5138', rope: '#9a8a66', label: [3, 4, 3][v], lid: [5, 0.32] }); },
  toolbox(R, v) {
    const A = kit(), L = kit(), S = A.b('steel'), Q = L.b('steel'), w = 0.55, h = 0.3, d = 0.28, lt = 0.075, H = h - lt, X = w / 2, Z = d / 2, c = ['#a32d23', '#2f5682', '#4a6a4a'][v], e = T(c, 1.35);
    bev(S, -X, 0.012, -Z, X, H - 0.004, Z, c, 0.007, e, true); rim(S, -X + 0.007, -Z + 0.007, X - 0.007, Z - 0.007, 0.006, H - 0.004, e); S.box(-X + 0.012, 0, -Z + 0.012, X - 0.012, 0.014, Z - 0.012, '#2b2b29'); bev(S, -X * 0.86, 0.045, Z - 0.002, X * 0.86, H - 0.06, Z + 0.004, T(c, 0.94), 0.004, e); for (const s of [-1, 1]) bev(S, s > 0 ? X - 0.002 : -X - 0.004, 0.045, -Z * 0.72, s > 0 ? X + 0.004 : -X + 0.002, H - 0.06, Z * 0.72, T(c, 0.94), 0.004, e);
    for (const x of [-0.17, 0.17]) latch(S, x, H - 0.01, Z + 0.001, 1.1); A.lab.push([v === 2 ? 8 : 7, 0.0, 0.1, Z + 0.0052, 0.12, 0.06]);
    // inside: a lift-out tray with what was left in it
    cavity(S, -X + 0.012, 0.06, -Z + 0.012, X - 0.012, H - 0.004, Z - 0.012, T(c, 0.6)); S.box(-X + 0.02, 0.125, -0.012, X - 0.02, 0.2, -0.008, T(c, 0.7)); for (let i = 0; i < 7; i++) { const x = -0.22 + i * 0.07 + R() * 0.02, l = 0.09 + R() * 0.12, a = (R() - 0.5) * 0.5, z = R() < 0.5 ? -0.07 : 0.06; S.bar([x - Math.cos(a) * l / 2, 0.1 + R() * 0.03, z - Math.sin(a) * l / 2], [x + Math.cos(a) * l / 2, 0.1 + R() * 0.03, z + Math.sin(a) * l / 2], 0.012, i % 3 ? '#a4a7a2' : ['#c23a24', '#d0a22c', '#26404f'][i / 3 | 0], 0.009); }
    bev(Q, -X, 0, 0, X, lt - 0.012, d, c, 0.007, e); bev(Q, -X + 0.03, lt - 0.016, 0.03, X - 0.03, lt, d - 0.03, T(c, 1.03), 0.009, e); Q.quad([-X + 0.01, 0.001, 0.01], [X - 0.01, 0.001, 0.01], [X - 0.01, 0.001, d - 0.01], [-X + 0.01, 0.001, d - 0.01], T(c, 0.5)); for (const s of [-1, 1]) bev(Q, s * 0.125 - 0.012, lt - 0.002, d / 2 - 0.016, s * 0.125 + 0.012, lt + 0.018, d / 2 + 0.016, '#8f928c', 0.003);
    Q.tube([[-0.125, lt + 0.01, d / 2], [-0.122, lt + 0.036, d / 2], [-0.104, lt + 0.049, d / 2], [0.104, lt + 0.049, d / 2], [0.122, lt + 0.036, d / 2], [0.125, lt + 0.01, d / 2]], 0.0055, '#b0b3ac', 8); Q.tube([[-0.08, lt + 0.049, d / 2], [0.08, lt + 0.049, d / 2]], 0.0125, '#1d1d1c', 10);
    return [[-1, A], [0, L]];
  },
  medcase(R, v) {
    const A = kit(), L = kit(), S = A.b('steel'), Q = L.b('steel'), w = 0.6, h = 0.38, d = 0.4, lt = 0.114, H = h - lt, X = w / 2, Z = d / 2, c = ['#e6e4da', '#dfe3df', '#e8dfc8'][v], G = '#1c7a48', al = '#aeb3b0';
    bev(S, -X, 0.01, -Z, X, H - 0.012, Z, c, 0.018, T(c, 1.03), true); bev(S, -X - 0.003, H - 0.016, -Z - 0.003, X + 0.003, H - 0.001, Z + 0.003, al, 0.003, '#d5d8d4', 'ring'); rim(S, -X, -Z, X, Z, 0.015, H - 0.001, al); for (const x of [-X + 0.05, X - 0.05]) for (const z of [-Z + 0.05, Z - 0.05]) S.cyl(x, 0, z, 0.016, 0.012, '#222321', { seg: 10 }); for (const x of [-0.2, 0.2]) latch(S, x, H - 0.004, Z + 0.003, 1.2);
    const cross = (B, x, y, z, k, up) => { for (const [a, b] of [[0.5, 0.17], [0.17, 0.5]]) { if (up) B.quad([x - a * k, y, z + b * k], [x + a * k, y, z + b * k], [x + a * k, y, z - b * k], [x - a * k, y, z - b * k], G); else B.quad([x - a * k, y - b * k, z], [x + a * k, y - b * k, z], [x + a * k, y + b * k, z], [x - a * k, y + b * k, z], G); } }; cross(S, -0.12, H * 0.5, Z + 0.0012, 0.12); A.lab.push([6, 0.08, H * 0.5, Z + 0.002, 0.2, 0.1]);
    S.tube([[-0.07, H - 0.03, Z + 0.004], [-0.068, H - 0.032, Z + 0.03], [0.068, H - 0.032, Z + 0.03], [0.07, H - 0.03, Z + 0.004]], 0.006, '#3a3c3a', 8); S.tube([[-0.055, H - 0.032, Z + 0.03], [0.055, H - 0.032, Z + 0.03]], 0.0105, '#262726', 10);
    cavity(S, -X + 0.014, 0.05, -Z + 0.014, X - 0.014, H - 0.001, Z - 0.014, '#b9bdb6'); S.box(-0.06, 0.05, -Z + 0.016, -0.054, H - 0.05, Z - 0.016, '#c9ccc6'); S.box(-0.05, 0.05, 0.01, X - 0.016, H - 0.05, 0.016, '#c9ccc6'); { const D = A.b('solid'); for (let i = 0; i < 4; i++) D.cyl(-0.24 + (i % 2) * 0.09, 0.05, -0.1 + (i >> 1) * 0.14, 0.036, 0.075 + R() * 0.02, i % 3 ? '#e9e7de' : '#d8cdb4', { seg: 14 }); for (let i = 0; i < 4; i++) { const x = 0.0 + i * 0.066; D.cyl(x, 0.05, -0.1, 0.022, 0.1, ['#6b3f22', '#dfe4e2', '#6b3f22', '#2f5d6b'][i], { seg: 12 }); D.cyl(x, 0.15, -0.1, 0.014, 0.02, '#e6e4da', { seg: 10 }); } D.box(0.0, 0.05, 0.05, 0.2, 0.1, 0.15, '#dcdacd'); }
    bev(Q, -X, 0.003, 0, X, lt, d, c, 0.018, T(c, 1.03)); Q.quad([-X + 0.02, 0.002, 0.02], [X - 0.02, 0.002, 0.02], [X - 0.02, 0.002, d - 0.02], [-X + 0.02, 0.002, d - 0.02], '#a9ada6'); cross(Q, 0, lt + 0.0012, d / 2, 0.24, true); return [[-1, A], [0, L]];
  },
  weaponbox(R, v) {
    const A = kit(), L = kit(), S = A.b('steel'), Q = L.b('steel'), w = 1.3, h = 0.32, d = 0.5, lt = 0.112, H = h - lt, X = w / 2, Z = d / 2, c = ['#59624a', '#3a3d3b', '#8d8163'][v], al = ['#8a8d80', '#8f9490', '#7c7660'][v];
    bev(S, -X, 0.014, -Z, X, H - 0.006, Z, c, 0.012, undefined, true); bev(S, -X - 0.004, H - 0.018, -Z - 0.004, X + 0.004, H - 0.001, Z + 0.004, al, 0.003, undefined, 'ring'); rim(S, -X - 0.001, -Z - 0.001, X + 0.001, Z + 0.001, 0.016, H - 0.001, al); bev(S, -X - 0.003, 0.0, -Z - 0.003, X + 0.003, 0.02, Z + 0.003, al, 0.004); for (const s of [-1, 1]) for (const q of [-1, 1]) bev(S, s > 0 ? X - 0.026 : -X - 0.004, 0.01, q > 0 ? Z - 0.026 : -Z - 0.004, s > 0 ? X + 0.004 : -X + 0.026, H - 0.008, q > 0 ? Z + 0.004 : -Z + 0.026, al, 0.005);
    for (let i = 0; i < 6; i++) { const x = -0.5 + i * 0.2; for (const s of [-1, 1]) bev(S, x - 0.011, 0.03, s > 0 ? Z - 0.002 : -Z - 0.008, x + 0.011, H - 0.024, s > 0 ? Z + 0.008 : -Z + 0.002, T(c, 0.96), 0.004); } for (const x of [-0.4, 0, 0.4]) latch(S, x, H - 0.004, Z + 0.005, 1.35); for (const s of [-1, 1]) { const x = s * (X + 0.004); S.tube([[x, H * 0.62, -0.075], [x + s * 0.022, H * 0.6, -0.07], [x + s * 0.026, H * 0.58, 0], [x + s * 0.022, H * 0.6, 0.07], [x, H * 0.62, 0.075]], 0.0085, '#23241f', 8); }
    A.lab.push([5, -0.2, H * 0.48, Z + 0.0015, 0.17, 0.085]); A.lab.push([15, 0.2, H * 0.48, Z + 0.0015, 0.17, 0.085]);
    // foam with the bed of the rifle cut into it
    cavity(S, -X + 0.014, 0.12, -Z + 0.014, X - 0.014, H - 0.001, Z - 0.014, '#2a2b28'); { const F = A.b('solid'); F.quad([-X + 0.015, 0.165, Z - 0.015], [X - 0.015, 0.165, Z - 0.015], [X - 0.015, 0.165, -Z + 0.015], [-X + 0.015, 0.165, -Z + 0.015], '#34352f'); for (const [x0, z0, x1, z1] of [[-0.5, -0.03, 0.44, 0.03], [-0.52, -0.05, -0.28, 0.05], [-0.2, 0.0, -0.13, 0.13], [-0.02, 0.0, 0.05, 0.15], [0.12, 0.08, 0.3, 0.16], [-0.3, -0.18, 0.05, -0.11]]) F.quad([x0, 0.1655, z1], [x1, 0.1655, z1], [x1, 0.1655, z0], [x0, 0.1655, z0], '#0f100e'); }
    bev(Q, -X, 0.004, 0, X, lt, d, c, 0.016); for (let i = 0; i < 6; i++) { const x = -0.5 + i * 0.2; bev(Q, x - 0.011, lt - 0.003, 0.03, x + 0.011, lt + 0.006, d - 0.03, T(c, 0.96), 0.004); } Q.quad([-X + 0.02, 0.003, 0.02], [X - 0.02, 0.003, 0.02], [X - 0.02, 0.003, d - 0.02], [-X + 0.02, 0.003, d - 0.02], '#262722'); L.lab.push([5, 0.2, lt + 0.0015, d * 0.5, 0.17, 0.085, 'y']); return [[-1, A], [0, L]];
  },
  jacket(R, v) {      // a work coat, folded once and dropped
    const A = kit(), L = kit(), C = A.b('cloth'), F = L.b('cloth'), c = ['#59604a', '#3f4f66', '#7a6a4c'][v], d2 = T(c, 0.8);
    soft(C, 0, 0, 0.0, 0.66, 0.135, 0.47, c, R, { yaw: 0.3, e: 4.2, amp: 0.014, nu: 34 }); soft(C, -0.02, 0.06, -0.03, 0.56, 0.105, 0.36, T(c, 1.05), R, { yaw: 0.34, e: 3.6, amp: 0.016, nu: 30 });
    // sleeves over the front, cuffs, collar
    soft(C, 0.13, 0.0, 0.225, 0.5, 0.1, 0.13, T(c, 0.93), R, { yaw: -0.42, e: 2.6, amp: 0.013, f: 15 }); soft(C, -0.2, 0.035, 0.12, 0.44, 0.1, 0.125, T(c, 0.98), R, { yaw: 0.86, e: 2.6, amp: 0.012, f: 15 }); soft(C, 0.335, 0.004, 0.315, 0.07, 0.092, 0.135, d2, R, { yaw: -0.42, e: 3, amp: 0.003, nu: 12, nv: 6 }); soft(C, -0.33, 0.04, 0.268, 0.066, 0.09, 0.128, d2, R, { yaw: 0.86, e: 3, amp: 0.003, nu: 12, nv: 6 });
    soft(C, 0.05, 0.11, -0.175, 0.36, 0.066, 0.1, d2, R, { yaw: 0.34, e: 2.8, amp: 0.006, nu: 16, nv: 7 });
    // the flap that is thrown open: front panel with pocket, buttons
    soft(F, 0, -0.012, 0, 0.4, 0.04, 0.27, T(c, 1.08), R, { yaw: 0.3, e: 4, amp: 0.006, nu: 18, nv: 6 }); soft(F, 0.05, 0.016, 0.03, 0.15, 0.018, 0.12, T(c, 0.92), R, { yaw: 0.3, e: 5, amp: 0.002, nu: 12, nv: 5 }); { const S = L.b('solid'); for (const x of [-0.14, -0.05, 0.04, 0.13]) S.cyl(x * Math.cos(0.3) + 0.105 * Math.sin(0.3), 0.022, -x * Math.sin(0.3) + 0.105 * Math.cos(0.3), 0.0085, 0.006, '#2a251d', { seg: 8 }); }
    return [[-1, A], [0, L]];
  },
  safe(R, v) {
    const A = kit(), L = kit(), S = A.b('steel'), Q = L.b('steel'), w = 0.7, h = 0.8, d = 0.65, X = w / 2, Z = d / 2, zf = Z - d * 0.1, c = ['#56635a', '#4a4f58', '#6b5f4e'][v], e = T(c, 1.3), br = '#a98a45';
    bev(S, -X, 0.03, -Z, X, h, zf, c, 0.014, e); for (const x of [-X + 0.06, X - 0.06]) for (const z of [-Z + 0.07, zf - 0.07]) S.cyl(x, 0, z, 0.032, 0.034, '#232522', { seg: 12 }); bev(S, -X + 0.02, 0.06, zf - 0.002, X - 0.02, h - 0.02, zf + 0.004, T(c, 0.7), 0.003); // frame behind the door
    { const y0 = 0.1, y1 = h - 0.07, x0 = -X + 0.075, x1 = X - 0.075, zz = zf + 0.0045, zb = -Z + 0.16; S.quad([x0, y0, zb], [x1, y0, zb], [x1, y1, zb], [x0, y1, zb], '#23262a'); S.quad([x0, y0, zz], [x1, y0, zz], [x1, y0, zb], [x0, y0, zb], '#3a3e40'); S.quad([x0, y0, zz], [x0, y0, zb], [x0, y1, zb], [x0, y1, zz], '#2c3032'); S.quad([x1, y0, zb], [x1, y0, zz], [x1, y1, zz], [x1, y1, zb], '#2c3032'); const ys = (y0 + y1) / 2; S.box(x0, ys, zb, x1, ys + 0.012, zf - 0.02, '#4a4f50'); const P = A.b('solid'); P.box(-0.2, y0, -0.06, -0.02, y0 + 0.07, 0.1, '#c9c0a4'); P.box(0.05, y0, -0.04, 0.2, y0 + 0.13, 0.08, '#6a4a30'); P.box(-0.18, ys + 0.012, -0.02, 0.06, ys + 0.03, 0.12, '#ded8c4'); }
    // door (hinge line at x 0, front face z 0): plate, recessed panel, dial, three-spoke handle, hinges, maker's plate
    const t = d * 0.1; bev(Q, 0.004, 0.034, -t + 0.006, w - 0.004, h - 0.004, 0, c, 0.012, e); bev(Q, 0.06, 0.09, -0.002, w - 0.06, h - 0.06, 0.005, T(c, 1.05), 0.005, e); Q.quad([w - 0.03, 0.06, -t + 0.005], [0.03, 0.06, -t + 0.005], [0.03, h - 0.03, -t + 0.005], [w - 0.03, h - 0.03, -t + 0.005], T(c, 0.6)); for (const y of [0.13, h - 0.21]) Q.cyl(-0.002, y, -0.004, 0.017, 0.1, '#7f837b', { seg: 12 });
    Q.cyl(w * 0.66, h * 0.62, 0.004, 0.056, 0.01, '#8d8f88', { seg: 28, axis: 'z' }); Q.cyl(w * 0.66, h * 0.62, 0.014, 0.043, 0.018, '#1f211f', { seg: 28, axis: 'z', rTop: 0.038 }); Q.cyl(w * 0.66, h * 0.62, 0.032, 0.016, 0.014, br, { seg: 16, axis: 'z' }); for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, r0 = i % 5 ? 0.047 : 0.0445; Q.bar([w * 0.66 + Math.cos(a) * r0, h * 0.62 + Math.sin(a) * r0, 0.0148], [w * 0.66 + Math.cos(a) * 0.053, h * 0.62 + Math.sin(a) * 0.053, 0.0148], 0.0018, '#e8e4d4', 0.001); }
    Q.cyl(w * 0.66, h * 0.4, 0.004, 0.034, 0.02, br, { seg: 20, axis: 'z', rTop: 0.026 }); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5, p = [w * 0.66 + Math.cos(a) * 0.088, h * 0.4 + Math.sin(a) * 0.088, 0.042]; Q.tube([[w * 0.66, h * 0.4, 0.026], [w * 0.66 + Math.cos(a) * 0.05, h * 0.4 + Math.sin(a) * 0.05, 0.036], p], 0.0085, '#b9bcb4', 8); Q.cyl(p[0], p[1], p[2] - 0.012, 0.014, 0.024, '#2a2c29', { seg: 12, axis: 'z' }); } L.lab.push([9, w * 0.28, h * 0.78, 0.0062, 0.15, 0.075]);
    return [[-1, A], [0, L]];
  },
  computer(R, v) {
    const A = kit(), L = kit(), S = A.b('steel'), P = A.b('solid'), w = 0.22, h = 0.48, d = 0.5, X = w / 2, Z = d / 2, c = ['#cfc8b2', '#c2c4bd', '#3b3d3f'][v], x1 = X * 0.7;
    bev(S, -X, 0.012, -Z, x1, h, Z - 0.022, T(c, 0.94), 0.005); bev(P, -X - 0.001, 0.008, Z - 0.024, X - 0.002, h + 0.001, Z, c, 0.007); for (const x of [-X + 0.03, X - 0.04]) for (const z of [-Z + 0.05, Z - 0.05]) P.box(x - 0.014, 0, z - 0.02, x + 0.014, 0.014, z + 0.02, '#1b1b1a');
    for (let i = 0; i < 2; i++) { bev(P, -0.078, h - 0.075 - i * 0.052, Z - 0.002, 0.07, h - 0.032 - i * 0.052, Z + 0.004, T(c, 0.92), 0.002); P.box(-0.066, h - 0.051 - i * 0.052, Z + 0.004, 0.058, h - 0.048 - i * 0.052, Z + 0.0048, '#1c1c1b'); P.box(0.044, h - 0.068 - i * 0.052, Z + 0.004, 0.058, h - 0.061 - i * 0.052, Z + 0.006, T(c, 0.75)); } P.box(-0.05, h - 0.162, Z - 0.0005, 0.045, h - 0.144, Z + 0.0012, '#232322'); P.cyl(0.02, h - 0.215, Z - 0.001, 0.015, 0.006, T(c, 0.8), { seg: 16, axis: 'z' }); P.cyl(-0.03, h - 0.215, Z - 0.001, 0.0035, 0.003, '#4be07a', { seg: 8, axis: 'z' }); for (let i = 0; i < 9; i++) P.box(-0.07, 0.045 + i * 0.014, Z - 0.0005, 0.064, 0.051 + i * 0.014, Z + 0.0008, '#1d1d1c'); A.lab.push([14, -0.04, h - 0.262, Z + 0.0015, 0.07, 0.035]);
    // what the side panel hides
    S.quad([x1 + 0.0006, 0.03, Z - 0.03], [x1 + 0.0006, 0.03, -Z + 0.02], [x1 + 0.0006, h - 0.02, -Z + 0.02], [x1 + 0.0006, h - 0.02, Z - 0.03], '#23241f'); P.box(x1, 0.08, -Z + 0.05, x1 + 0.004, 0.32, 0.03, '#1f5a3a'); P.box(x1, h - 0.13, -Z + 0.03, x1 + 0.014, h - 0.03, -0.08, '#8c8f8a'); P.box(x1, 0.2, -0.13, x1 + 0.013, 0.26, -0.07, '#6f726d'); for (let i = 0; i < 3; i++) P.box(x1, 0.1 + i * 0.026, -0.2, x1 + 0.012, 0.106 + i * 0.026, -0.05, '#2c2f2a'); P.box(x1, 0.06, 0.09, x1 + 0.012, 0.12, 0.2, '#b2b4ae');
    { const Q = L.b('steel'), t = w * 0.15; bev(Q, -t, 0.014, -Z + 0.002, 0, h - 0.001, Z - 0.026, T(c, 0.97), 0.004); for (let i = 0; i < 7; i++) Q.box(-0.0005, 0.06 + i * 0.013, -Z + 0.06, 0.0007, 0.066 + i * 0.013, -0.05, '#25261f'); }
    return [[-1, A], [0, L]];
  },
  filing(R, v) {
    const A = kit(), S = A.b('steel'), w = 0.55, h = 1.3, d = 0.6, X = w / 2, Z = d / 2, c = ['#8f978f', '#9a9484', '#76838a'][v], lab = [10, 11, 12, 13], parts = [[-1, A]];
    bev(S, -X, 0.03, -Z, X, h, Z - 0.012, c, 0.007); S.box(-X + 0.01, 0, -Z + 0.02, X - 0.01, 0.032, Z - 0.03, '#2b2d2b'); S.quad([-X + 0.015, 0.05, Z - 0.0115], [X - 0.015, 0.05, Z - 0.0115], [X - 0.015, h - 0.02, Z - 0.0115], [-X + 0.015, h - 0.02, Z - 0.0115], '#1b1c1a');
    const face = (K, y0, zf) => { const B = K.b('steel'), a = (R() - 0.5) * 0.004, y1 = y0 + 0.285, t = T(c, 0.97 + R() * 0.08); bev(B, -X + 0.018, y0 + 0.004, zf - 0.02, X - 0.018, y1 - 0.004, zf + a, t, 0.006); bev(B, -X + 0.045, y0 + 0.03, zf + a - 0.002, X - 0.045, y1 - 0.03, zf + a + 0.003, T(t, 1.02), 0.003); B.box(-0.055, y1 - 0.085, zf + a + 0.003, 0.055, y1 - 0.044, zf + a + 0.006, '#777d77'); bev(B, -0.07, y0 + 0.09, zf + a + 0.002, 0.07, y0 + 0.112, zf + a + 0.024, '#a7aba4', 0.005, '#d2d5ce'); B.cyl(X - 0.05, y1 - 0.05, zf + a + 0.002, 0.009, 0.005, '#c2c5be', { seg: 10, axis: 'z' }); return [y1 - 0.0645, zf + a + 0.0068]; };
    for (let i = 0; i < 4; i++) { const Y = 0.1 + i * 0.3, o = i % 2 === 0 ? kit() : A, dy = i % 2 === 0 ? -0.02 : Y - 0.02, [ly, lz] = face(o, dy, Z + 0.012); o.lab.push([lab[(i + v) % 4], 0, ly, lz, 0.086, 0.034]);
      if (o !== A) { const B = o.b('steel'), P = o.b('solid'), x0 = -X + 0.03, x1 = X - 0.03, z0 = -Z + 0.06, z1 = Z - 0.008, y0 = 0.0, y1 = 0.2; for (const x of [x0, x1]) B.box(x - 0.003, y0, z0, x + 0.003, y1, z1, T(c, 0.8)); B.box(x0, y0, z0, x1, y0 + 0.006, z1, T(c, 0.7)); B.box(x0, y0, z0, x1, y1, z0 + 0.006, T(c, 0.8)); for (let k = 0; k < 13; k++) { const z = z1 - 0.03 - k * 0.036 - R() * 0.01, y = 0.17 + R() * 0.04; P.box(x0 + 0.02, 0.01, z - 0.012 * R() - 0.004, x1 - 0.02 - R() * 0.03, y, z, ['#c9b382', '#d8cba6', '#b7a478', '#8fa08a', '#e4dfcf'][R() * 5 | 0]); } parts.push([i / 2, o]); } }
    return parts;
  },
};

const SETS = new Map();
/** Give a container of src/loot.js its look. Safe to call again: a dressed box is left alone, and so are hung jackets and server cabinets: models of their own. */
export function dressBox(K, c) {
  const g = c.model; if (!g || g.userData.dm || c.hang || g.userData.type === 'server') return; g.userData.dm = true; const make = KINDS[c.type], P = g.position; if (!make) return;
  const v = Math.abs(Math.round(P.x * 31 + P.z * 17 + P.y * 7)) % 3, key = c.type + v; let S = SETS.get(key); if (!S) { S = make(mulberry32(700 + v * 13 + c.type.length * 101), v).map(([to, k]) => [to, k.out()]); SETS.set(key, S); }
  g.traverse((o) => { if (o.isMesh && o.material !== g.userData.led) o.visible = false; });
  const near = (g.userData.near = []); for (const [to, L] of S) { const p = to < 0 ? g : g.userData.opens[to]?.o; if (!p) continue; for (const [k, geo] of L) { const m = new THREE.Mesh(geo, k === 'label' ? labelMat() : K.M[k]); m.userData.deco = true; m.receiveShadow = true; m.castShadow = false; if (k === 'label') { m.renderOrder = 2; near.push(m); } p.add(m); } }
}
